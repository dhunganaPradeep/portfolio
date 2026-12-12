FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY main.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/contact-api .

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/contact-api /contact-api
EXPOSE 8080
ENTRYPOINT ["/contact-api"]
