package main
import("context";"crypto/tls";"encoding/json";"errors";"fmt";"io";"log";"net";"net/http";"net/mail";"net/smtp";"net/url";"os";"strings";"sync";"time")
type config struct{origin,secret,expectedHost,host,port,user,pass,to,from,addr string;trustProxy bool}
type payload struct{Name string `json:"name"`;Email string `json:"email"`;Subject string `json:"subject"`;Message string `json:"message"`;Website string `json:"website"`;Token string `json:"turnstileToken"`}
type limiter struct{mu sync.Mutex;hits map[string][]time.Time}
func(l *limiter)allow(ip string)bool{l.mu.Lock();defer l.mu.Unlock();now:=time.Now();if len(l.hits)>10000{for key,items:=range l.hits{kept:=items[:0];for _,t:=range items{if now.Sub(t)<10*time.Minute{kept=append(kept,t)}};if len(kept)==0{delete(l.hits,key)}else{l.hits[key]=kept}}};recent:=[]time.Time{};for _,t:=range l.hits[ip]{if now.Sub(t)<10*time.Minute{recent=append(recent,t)}};if len(recent)>=5{l.hits[ip]=recent;return false};l.hits[ip]=append(recent,now);return true}
func env(k,d string)string{if v:=strings.TrimSpace(os.Getenv(k));v!=""{return v};return d}
func reply(w http.ResponseWriter,n int,v any){w.Header().Set("Content-Type","application/json");w.WriteHeader(n);_=json.NewEncoder(w).Encode(v)}
func clientIP(r *http.Request,trustProxy bool)string{
 if trustProxy{
  for _,header:=range []string{"CF-Connecting-IP","X-Forwarded-For"}{
   raw:=strings.TrimSpace(strings.Split(r.Header.Get(header),",")[0])
   if net.ParseIP(raw)!=nil{return raw}
  }
 }
 host,_,err:=net.SplitHostPort(r.RemoteAddr);if err==nil{return host};return r.RemoteAddr
}
func valid(s string,min,max int)bool{s=strings.TrimSpace(s);return len(s)>=min&&len(s)<=max&&!strings.ContainsRune(s,'\x00')}
func verify(ctx context.Context,secret,token,ip,expectedHost string)error{f:=url.Values{"secret":{secret},"response":{token}};if ip!=""{f.Set("remoteip",ip)};req,e:=http.NewRequestWithContext(ctx,"POST","https://challenges.cloudflare.com/turnstile/v0/siteverify",strings.NewReader(f.Encode()));if e!=nil{return e};req.Header.Set("Content-Type","application/x-www-form-urlencoded");client:=http.Client{Timeout:5*time.Second};res,e:=client.Do(req);if e!=nil{return e};defer res.Body.Close();var v struct{Success bool `json:"success"`;Hostname string `json:"hostname"`;Action string `json:"action"`};if e=json.NewDecoder(io.LimitReader(res.Body,16384)).Decode(&v);e!=nil{return e};if !v.Success||v.Hostname!=expectedHost||v.Action!="contact"{return errors.New("verification failed")};return nil}
func send(c config,p payload)error{
 subject:=strings.NewReplacer("\r"," ","\n"," ").Replace(p.Subject)
 body:=fmt.Sprintf("From: %s\r\nTo: %s\r\nReply-To: %s\r\nSubject: [Portfolio] %s\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nName: %s\nEmail: %s\n\n%s\n",c.from,c.to,p.Email,subject,p.Name,p.Email,p.Message)
 conn,err:=net.DialTimeout("tcp",net.JoinHostPort(c.host,c.port),5*time.Second);if err!=nil{return err}
 defer conn.Close()
 _=conn.SetDeadline(time.Now().Add(10*time.Second))
 client,err:=smtp.NewClient(conn,c.host);if err!=nil{return err};defer client.Close()
 if ok,_:=client.Extension("STARTTLS");!ok{return errors.New("SMTP server does not offer STARTTLS")}
 if err=client.StartTLS(&tls.Config{ServerName:c.host,MinVersion:tls.VersionTLS12});err!=nil{return err}
 if c.user!=""{if ok,_:=client.Extension("AUTH");!ok{return errors.New("SMTP server does not offer AUTH")};if err=client.Auth(smtp.PlainAuth("",c.user,c.pass,c.host));err!=nil{return err}}
 if err=client.Mail(c.from);err!=nil{return err}
 if err=client.Rcpt(c.to);err!=nil{return err}
 writer,err:=client.Data();if err!=nil{return err}
 if _,err=io.WriteString(writer,body);err!=nil{_=writer.Close();return err}
 if err=writer.Close();err!=nil{return err}
 return client.Quit()
}
func main(){c:=config{origin:env("ALLOWED_ORIGIN","https://dhunganapradip.com.np"),secret:os.Getenv("TURNSTILE_SECRET_KEY"),expectedHost:env("TURNSTILE_EXPECTED_HOSTNAME","dhunganapradip.com.np"),host:os.Getenv("SMTP_HOST"),port:env("SMTP_PORT","587"),user:os.Getenv("SMTP_USERNAME"),pass:os.Getenv("SMTP_PASSWORD"),to:env("CONTACT_TO","dhungana.pradip188@gmail.com"),from:os.Getenv("SMTP_FROM"),addr:env("LISTEN_ADDR",":8080"),trustProxy:strings.EqualFold(env("TRUST_PROXY","false"),"true")};lim:=limiter{hits:map[string][]time.Time{}};mux:=http.NewServeMux()
mux.HandleFunc("/healthz",func(w http.ResponseWriter,r *http.Request){if r.Method!="GET"{http.Error(w,"method not allowed",405);return};reply(w,200,map[string]string{"status":"ok"})})
mux.HandleFunc("/api/contact",func(w http.ResponseWriter,r *http.Request){origin:=r.Header.Get("Origin");w.Header().Set("Vary","Origin");if origin!=""&&origin!=c.origin{http.Error(w,"forbidden",403);return};if origin!=""{w.Header().Set("Access-Control-Allow-Origin",c.origin)};if r.Method=="OPTIONS"{w.Header().Set("Access-Control-Allow-Methods","POST, OPTIONS");w.Header().Set("Access-Control-Allow-Headers","Content-Type");w.WriteHeader(204);return};if r.Method!="POST"{w.Header().Set("Allow","POST, OPTIONS");http.Error(w,"method not allowed",405);return};if c.secret==""||c.host==""||c.from==""{reply(w,503,map[string]string{"error":"service not configured"});return};ip:=clientIP(r,c.trustProxy);if !lim.allow(ip){reply(w,429,map[string]string{"error":"rate limit exceeded"});return};r.Body=http.MaxBytesReader(w,r.Body,12<<10);defer r.Body.Close();var p payload;if e:=json.NewDecoder(r.Body).Decode(&p);e!=nil{reply(w,400,map[string]string{"error":"invalid request"});return};if p.Website!=""{reply(w,202,map[string]string{"status":"accepted"});return};if !valid(p.Name,1,100)||!valid(p.Subject,1,140)||!valid(p.Message,20,5000)||len(p.Email)>254{reply(w,400,map[string]string{"error":"invalid fields"});return};a,e:=mail.ParseAddress(p.Email);if e!=nil||a.Address!=p.Email||strings.ContainsAny(p.Email,"\r\n"){reply(w,400,map[string]string{"error":"invalid email"});return};if len(p.Token)<20||len(p.Token)>4096{reply(w,400,map[string]string{"error":"verification required"});return};ctx,cancel:=context.WithTimeout(r.Context(),7*time.Second);defer cancel();if e:=verify(ctx,c.secret,p.Token,ip,c.expectedHost);e!=nil{reply(w,403,map[string]string{"error":"verification failed"});return};if e:=send(c,p);e!=nil{log.Printf("mail delivery failed: %v",e);reply(w,502,map[string]string{"error":"delivery failed"});return};reply(w,202,map[string]string{"status":"sent"})})
s:=http.Server{Addr:c.addr,Handler:headers(mux),ReadHeaderTimeout:5*time.Second,ReadTimeout:10*time.Second,WriteTimeout:12*time.Second,IdleTimeout:60*time.Second};log.Printf("contact API listening on %s",c.addr);log.Fatal(s.ListenAndServe())}
func headers(next http.Handler)http.Handler{return http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){w.Header().Set("X-Content-Type-Options","nosniff");w.Header().Set("Referrer-Policy","no-referrer");w.Header().Set("Cache-Control","no-store");w.Header().Set("Content-Security-Policy","default-src 'none'; frame-ancestors 'none'");next.ServeHTTP(w,r)})}
