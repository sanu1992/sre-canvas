# SRE-Canvas — System Design, Linux Chaos & Python Interview Simulator

An interactive, 100% browser-based simulator for practicing **High-Level Design (HLD)**, **Site Reliability Engineering (SRE) incident triage**, **Low-Level Design (LLD)**, **DSA**, and **Python automation**—built for hyperscale engineering interview prep.

## Features

### 1. HLD & System Design Canvas
* **Drag-and-Drop Architecture:** Build systems from scratch using DNS, CDN, WAF/Rate Limiter, Load Balancer, API Gateway, App Instances, Mail Servers, Redis Cache, Message Queues (Kafka/RabbitMQ), Databases, and Object Storage.
* **8 Built-In Scenarios:** Payment API, Email Server (SMTP/IMAP), YouTube Video Streaming, Auth/Identity Service, E-Commerce Checkout, Real-Time Chat, URL Shortener, and LLM Inference/RAG API.
* **Deterministic Wiring Validator:** Flags missing networking layers, direct client-to-DB violations, and Single Points of Failure (SPOFs) when Critical Availability is enabled.

### 2. Stateful Virtual Linux OS & Chaos Lab
* **Interactive Terminal (`xterm.js`):** Click any compute, mail, cache, or DB node to open a live shell.
* **Break → Inspect → Fix:** Inject live faults (**CPU Spike**, **Memory Leak**, **Disk 100%**, **FD Exhaustion**) and triage them using real Linux commands:
  * *Inspect:* `top`, `ps aux`, `ps -efL`, `free -m`, `df -h`, `du -sh /var/*`, `lsof`, `ss -tulpn`, `journalctl`, `dmesg`, `systemctl status`
  * *Remediate:* `kill -9 <PID>`, `truncate -s 0 <filepath>`, `ulimit -n 65535`, `systemctl restart`

### 3. Python Lab (DSA, LLD & SRE Automation)
* **In-Browser CPython 3.12:** Powered by Monaco Editor and Pyodide (WebAssembly)—zero backend required.
* **Automated Test Suites:** Run and verify DSA algorithms, LLD classes (e.g., Token Bucket Rate Limiter), and SRE log-parsing scripts.

### 4. Local Ollama AI Interviewer (Optional)
* Connect directly to a local [Ollama](https://ollama.com/) instance (`http://127.0.0.1:11434`) to get Staff-level critiques on your HLD architecture and Big-O complexity reviews on your Python code.

---

## Local Development

```bash
git clone [https://github.com/](https://github.com/)<YOUR-USERNAME>/sre-canvas.git
cd sre-canvas
npm install
npm run dev