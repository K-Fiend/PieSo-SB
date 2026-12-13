# Security policy

## Supported versions

The latest release on the [Releases](https://github.com/K-Fiend/PieSo-SB/releases)
page receives security fixes.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Use GitHub's private vulnerability reporting:
**Security → Report a vulnerability** on the repository page.

Useful details:

- PieSo SB version (installed or portable) and Windows version
- Steps to reproduce, or a proof of concept
- Whether it requires the LAN/phone remote or local access

PieSo SB is a local soundboard:

- It binds to `0.0.0.0` so phones on the same network can connect, but LAN
  requests are blocked with `403` until **Go Live** is enabled on the PC.
- It has no accounts, cloud sync, telemetry, or outbound network calls beyond
  what your browser/machine does.
- Do not expose the port to the public internet. Use it on a trusted private
  network.
