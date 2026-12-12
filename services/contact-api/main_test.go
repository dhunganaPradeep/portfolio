package main

import (
	"fmt"
	"net/http/httptest"
	"testing"
	"time"
)

func TestValidText(t *testing.T) {
	cases := []struct {
		name       string
		value      string
		min, max   int
		want       bool
	}{
		{"valid", "A useful message", 1, 100, true},
		{"too short", "x", 20, 5000, false},
		{"too long", "abcdef", 1, 3, false},
		{"null byte", "hello\x00world", 1, 30, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := validText(tc.value, tc.min, tc.max); got != tc.want {
				t.Fatalf("validText() = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestValidMailbox(t *testing.T) {
	cases := []struct {
		value string
		want  bool
	}{
		{"person@example.com", true},
		{"Pradip <person@example.com>", false},
		{"person@example.com\r\nBcc:other@example.com", false},
		{"not-an-email", false},
	}
	for _, tc := range cases {
		if got := validMailbox(tc.value); got != tc.want {
			t.Errorf("validMailbox(%q) = %v, want %v", tc.value, got, tc.want)
		}
	}
}

func TestLimiterWindow(t *testing.T) {
	lim := &limiter{hits: make(map[string][]time.Time)}
	start := time.Date(2026, time.December, 12, 12, 0, 0, 0, time.UTC)

	for i := 0; i < rateLimit; i++ {
		if !lim.allowAt("192.0.2.10", start.Add(time.Duration(i)*time.Second)) {
			t.Fatalf("request %d was unexpectedly rejected", i+1)
		}
	}
	if lim.allowAt("192.0.2.10", start.Add(6*time.Second)) {
		t.Fatal("sixth request should be rate limited")
	}
	if !lim.allowAt("192.0.2.10", start.Add(rateWindow+time.Second)) {
		t.Fatal("request after the rate window should be allowed")
	}
}

func TestLimiterCapsTrackedIPs(t *testing.T) {
	now := time.Date(2026, time.December, 12, 12, 0, 0, 0, time.UTC)
	lim := &limiter{
		hits:      make(map[string][]time.Time, maxTrackedIPs),
		lastSweep: now,
	}
	for i := 0; i < maxTrackedIPs; i++ {
		lim.hits[fmt.Sprintf("192.0.%d.%d", i/256, i%256)] = []time.Time{now}
	}
	if lim.allowAt("198.51.100.1", now) {
		t.Fatal("new source IP should be rejected when the limiter table is full")
	}
}

func TestClientIPTrustBoundary(t *testing.T) {
	request := httptest.NewRequest("POST", "https://api.example.com/api/contact", nil)
	request.RemoteAddr = "192.0.2.10:12345"
	request.Header.Set("CF-Connecting-IP", "198.51.100.25")

	if got := clientIP(request, false); got != "192.0.2.10" {
		t.Fatalf("untrusted proxy header used: got %q", got)
	}
	if got := clientIP(request, true); got != "198.51.100.25" {
		t.Fatalf("trusted Cloudflare client IP not used: got %q", got)
	}
}
