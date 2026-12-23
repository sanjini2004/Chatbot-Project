pipeline {
    agent any
    options { disableConcurrentBuilds(); timeout(time: 30, unit: 'MINUTES') }
    stages {
        stage('Test')   { steps { sh 'docker build --target test ./backend' } }
        stage('Build')  { steps { sh 'docker compose build' } }
        stage('Deploy') { steps { sh 'docker compose up -d --remove-orphans' } }
        stage('Smoke test') {
            steps {
                sh '''
                for i in $(seq 1 60); do
                  docker compose exec -T frontend wget -qO- http://127.0.0.1/status | grep -q Loaded && exit 0
                  sleep 10
                done
                exit 1
                '''
            }
        }
    }
    post {
        failure { sh 'docker compose logs --tail=80 || true' }
        success { sh 'docker image prune -f' }
    }
}
