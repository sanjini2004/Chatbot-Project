#!/usr/bin/env bash
# Ubuntu 24.04: installs Docker + Jenkins and adds 4 GB swap. Run: sudo bash deploy/setup-ec2.sh
set -euo pipefail
apt-get update
apt-get install -y docker.io docker-compose-v2 docker-buildx git curl gnupg fontconfig openjdk-21-jre
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key -o /usr/share/keyrings/jenkins-keyring.asc
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" > /etc/apt/sources.list.d/jenkins.list
apt-get update
apt-get install -y jenkins
usermod -aG docker jenkins
usermod -aG docker "${SUDO_USER:-ubuntu}"
systemctl enable --now docker jenkins
systemctl restart jenkins
if [ ! -f /swapfile ]; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo "Jenkins unlock password:"; cat /var/lib/jenkins/secrets/initialAdminPassword || true
