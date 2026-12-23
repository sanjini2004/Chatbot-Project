# PDF RAG Chatbot (Docker + Jenkins, AWS EC2)

Browser -> Nginx + React (port 80) -> Flask API (5000, internal) -> Ollama (11434, internal)

## 1. Launch EC2
- Ubuntu 24.04, m7i-flex.large, 30 GB gp3 disk.
- Security group: ports 22, 80, 8080, all limited to **My IP**. The app has no login, so anyone who can reach port 80 can read chats and upload files.

## 2. Push to GitHub
Use a **private** repo: `backend/seed_docs/` holds your PDFs.

    git init && git add . && git commit -m "deployable chatbot"
    git branch -M main && git remote add origin <repo-url> && git push -u origin main

## 3. Set up the server
    git clone <repo-url> chatbot && cd chatbot
    sudo bash deploy/setup-ec2.sh

A private repo needs a GitHub token or deploy key to clone.

## 4. First deploy
    sudo docker compose up -d --build

The first run downloads the models. Open `http://<EC2-public-IP>` and wait for the status to show **Loaded**.

## 5. Jenkins
1. Open `http://<EC2-public-IP>:8080`, unlock it and install the suggested plugins.
2. New Item > Pipeline > "Pipeline script from SCM" > Git, your repo URL and credentials, branch `main`, script path `Jenkinsfile`.
3. Click **Build Now**. It tests, builds, deploys and smoke-tests.

For automatic builds, enable "Poll SCM" with `H/5 * * * *`.

## Change the model
Put `LLM_MODEL=qwen2.5:1.5b` in `.env` (manual runs) or in Jenkins global environment variables. It answers better but slower.

## Troubleshooting
    sudo docker compose ps
    sudo docker compose logs -f backend ollama model-pull

Chats, uploads and the index persist in Docker volumes. `docker compose down -v` deletes them.
