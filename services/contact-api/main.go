package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/mail"
	"net/smtp"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	maxRequestBytes = 12 << 10
	maxTrackedIPs   = 20_000
	rateWindow      = 10 * time.Minute
	rateLimit       = 5
)

type config struct {
	origin       string
	secret       string
	expectedHost string
	host         string
	port         string
	user         string
	pass         string
	to           string
	from         string
	addr         string
	trustProxy   bool
}

type payload struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Subject  string `json:"subject"`
	Message  string `json:"message"`
	Website  string `json:"website"`
	Token    string `json:"turnstileToken"`
}

type limiter struct {
	mu        sync.Mutex
	hits      map[string][]time.Time
	lastSweep time.Time
}

func (l *limiter) allow(ip string) bool {
	return l.allowAt(ip, time.Now())
}

func (l *limiter) allowAt(ip string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	if l.hits == nil {
		l.hits = make(map[string][]time.Time)
	}

	// Sweep at most once per minute so a large IP map cannot force an O(n)
	// cleanup on every request.
	if l.lastSweep.IsZero() || now.Sub(l.lastSweep) >= time.Minute {
		for key, times := range l.hits {
			recent := times[:0]
			for _, t := range times {
				if now.Sub(t) < rateWindow {
					recent = append(recent, t)
				}
			}
			if len(recent) == 0 {
				delete(l.hits, key)
			} else {
				l.hits[key] = recent
			}
		}
		l.lastSweep = now
	}

	if _, exists := l.hits[ip]; !exists && len(l.hits) >= maxTrackedIPs {
		// Fail closed for new source IPs if the in-memory table is saturated.
		// Existing clients can still use their current rate-limit bucket.
		return false
	}

	recent := l.hits[ip]
	if len(recent) >= rateLimit {
		return false
	}
	l.hits[ip] = append(recent, now)
	return true
}

func env(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}

func reply(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func validText(value string, min, max int) bool {
	value = strings.TrimSpace(value)
	return len(value) >= min && len(value) <= max && !strings.ContainsRune(value, '\x00')
}

func validMailbox(value string) bool {
	address, err := mail.ParseAddress(value)
	return err == nil && address.Address == value && !strings.ContainsAny(value, "\r\n")
}

func clientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		for _, header := range []string{"CF-Connecting-IP", "X-Forwarded-For"} {
			candidate := strings.TrimSpace(strings.Split(r.Header.Get(header), ",")[0])
			if net.ParseIP(candidate) != nil {
				return candidate
			}
		}
	}

	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	if net.ParseIP(r.RemoteAddr) != nil {
		return r.RemoteAddr
	}
	return "unknown"
}

func validateConfig(c config) error {
	if c.secret == "" {
		return errors.New("TURNSTILE_SECRET_KEY is required")
	}
	if c.host == "" {
		return errors.New("SMTP_HOST is required")
	}
	if c.from == "" || !validMailbox(c.from) {
		return errors.New("SMTP_FROM must be a bare email address")
	}
	if !validMailbox(c.to) {
		return errors.New("CONTACT_TO must be a bare email address")
	}

	origin, err := url.Parse(c.origin)
	if err != nil || origin.Host == "" || origin.Path != "" || origin.RawQuery != "" || origin.Fragment != "" {
		return errors.New("ALLOWED_ORIGIN must be an origin without a path")
	}
	if origin.Scheme != "https" && !(origin.Scheme == "http" && (origin.Hostname() == "localhost" || origin.Hostname() == "127.0.0.1")) {
		return errors.New("ALLOWED_ORIGIN must use HTTPS (HTTP is allowed only for localhost)")
	}
	if c.expectedHost == "" || strings.ContainsAny(c.expectedHost, "/?#") {
		return errors.New("TURNSTILE_EXPECTED_HOSTNAME must be a hostname")
	}
	port, err := strconv.Atoi(c.port)
	if err != nil || port < 1 || port > 65535 {
		return errors.New("SMTP_PORT must be a valid TCP port")
	}
	if c.addr == "" {
		return errors.New("LISTEN_ADDR cannot be empty")
	}
	return nil
}

func verifyTurnstile(ctx context.Context, secret, token, ip, expectedHost string) error {
	form := url.Values{
		"secret":   {secret},
		"response": {token},
	}
	if ip != "" && ip != "unknown" {
		form.Set("remoteip", ip)
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		"https://challenges.cloudflare.com/turnstile/v0/siteverify",
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	client := &http.Client{Timeout: 5 * time.Second}
	response, err := client.Do(req)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("Turnstile siteverify returned HTTP %d", response.StatusCode)
	}

	var result struct {
		Success  bool   `json:"success"`
		Hostname string `json:"hostname"`
		Action   string `json:"action"`
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, 16<<10)).Decode(&result); err != nil {
		return err
	}
	if !result.Success || result.Hostname != expectedHost || result.Action != "contact" {
		return errors.New("Turnstile verification failed")
	}
	return nil
}

func sendMail(c config, p payload) error {
	subject := strings.NewReplacer("\r", " ", "\n", " ").Replace(p.Subject)
	body := fmt.Sprintf(
		"From: %s\r\nTo: %s\r\nReply-To: %s\r\nSubject: [Portfolio] %s\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nName: %s\nEmail: %s\n\n%s\n",
		c.from, c.to, p.Email, subject, p.Name, p.Email, p.Message,
	)

	connection, err := net.DialTimeout("tcp", net.JoinHostPort(c.host, c.port), 5*time.Second)
	if err != nil {
		return err
	}
	defer connection.Close()
	_ = connection.SetDeadline(time.Now().Add(10 * time.Second))

	client, err := smtp.NewClient(connection, c.host)
	if err != nil {
		return err
	}
	defer client.Close()

	if ok, _ := client.Extension("STARTTLS"); !ok {
		return errors.New("SMTP server does not offer STARTTLS")
	}
	if err := client.StartTLS(&tls.Config{
		ServerName: c.host,
		MinVersion: tls.VersionTLS12,
	}); err != nil {
		return err
	}

	if c.user != "" {
		if ok, _ := client.Extension("AUTH"); !ok {
			return errors.New("SMTP server does not offer AUTH")
		}
		if err := client.Auth(smtp.PlainAuth("", c.user, c.pass, c.host)); err != nil {
			return err
		}
	}
	if err := client.Mail(c.from); err != nil {
		return err
	}
	if err := client.Rcpt(c.to); err != nil {
		return err
	}

	writer, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := io.WriteString(writer, body); err != nil {
		_ = writer.Close()
		return err
	}
	if err := writer.Close(); err != nil {
		return err
	}
	return client.Quit()
}

func main() {
	c := config{
		origin:       env("ALLOWED_ORIGIN", "https://dhunganapradip.com.np"),
		secret:       os.Getenv("TURNSTILE_SECRET_KEY"),
		expectedHost: env("TURNSTILE_EXPECTED_HOSTNAME", "dhunganapradip.com.np"),
		host:         os.Getenv("SMTP_HOST"),
		port:         env("SMTP_PORT", "587"),
		user:         os.Getenv("SMTP_USERNAME"),
		pass:         os.Getenv("SMTP_PASSWORD"),
		to:           env("CONTACT_TO", "dhungana.pradip188@gmail.com"),
		from:         os.Getenv("SMTP_FROM"),
		addr:         env("LISTEN_ADDR", ":8080"),
		trustProxy:   strings.EqualFold(env("TRUST_PROXY", "false"), "true"),
	}
	if err := validateConfig(c); err != nil {
		log.Fatalf("invalid contact API configuration: %v", err)
	}

	limits := &limiter{hits: make(map[string][]time.Time)}
	mux := http.NewServeMux()

	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		reply(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	mux.HandleFunc("/api/contact", func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		w.Header().Set("Vary", "Origin")
		if origin != "" && origin != c.origin {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		if origin != "" {
			w.Header().Set("Access-Control-Allow-Origin", c.origin)
		}

		if r.Method == http.MethodOptions {
			w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST, OPTIONS")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}

		ip := clientIP(r, c.trustProxy)
		if !limits.allow(ip) {
			reply(w, http.StatusTooManyRequests, map[string]string{"error": "rate limit exceeded"})
			return
		}

		r.Body = http.MaxBytesReader(w, r.Body, maxRequestBytes)
		defer r.Body.Close()
		decoder := json.NewDecoder(r.Body)
		var p payload
		if err := decoder.Decode(&p); err != nil {
			reply(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
			return
		}
		var trailing any
		if err := decoder.Decode(&trailing); err != io.EOF {
			reply(w, http.StatusBadRequest, map[string]string{"error": "invalid request"})
			return
		}

		if p.Website != "" {
			reply(w, http.StatusAccepted, map[string]string{"status": "accepted"})
			return
		}
		if !validText(p.Name, 1, 100) || !validText(p.Subject, 1, 140) ||
			!validText(p.Message, 20, 5000) || len(p.Email) > 254 || !validMailbox(p.Email) {
			reply(w, http.StatusBadRequest, map[string]string{"error": "invalid fields"})
			return
		}
		if len(p.Token) < 20 || len(p.Token) > 4096 {
			reply(w, http.StatusBadRequest, map[string]string{"error": "verification required"})
			return
		}

		ctx, cancel := context.WithTimeout(r.Context(), 7*time.Second)
		defer cancel()
		if err := verifyTurnstile(ctx, c.secret, p.Token, ip, c.expectedHost); err != nil {
			reply(w, http.StatusForbidden, map[string]string{"error": "verification failed"})
			return
		}
		if err := sendMail(c, p); err != nil {
			log.Printf("contact delivery failed: %v", err)
			reply(w, http.StatusBadGateway, map[string]string{"error": "delivery failed"})
			return
		}
		reply(w, http.StatusAccepted, map[string]string{"status": "sent"})
	})

	server := &http.Server{
		Addr:              c.addr,
		Handler:           securityHeaders(mux),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      12 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}
	log.Printf("contact API listening on %s", c.addr)
	log.Fatal(server.ListenAndServe())
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		next.ServeHTTP(w, r)
	})
}
