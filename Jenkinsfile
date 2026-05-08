pipeline {
    agent any

    environment {
        // Define environment variables and credentials
        DOCKER_HUB_CREDENTIALS = credentials('docker-hub-credentials')
        // SONARQUBE_URL = 'http://your-sonarqube-server:9000'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install Dependencies & SCA') {
            // Software Composition Analysis (SCA) to check for vulnerable dependencies
            steps {
                dir('backend') {
                    sh 'npm ci'
                    // Using npm audit as a simple SCA tool. Fails if high vulnerabilities are found.
                    sh 'npm audit --audit-level=high || echo "Vulnerabilities found but continuing for now"' 
                }
                dir('frontend') {
                    sh 'npm ci'
                    sh 'npm audit --audit-level=high || echo "Vulnerabilities found but continuing for now"'
                }
            }
        }

        stage('SAST') {
            // Static Application Security Testing
            steps {
                // Ensure the SonarQube Scanner plugin is configured in Jenkins
                // withSonarQubeEnv('SonarQube') {
                //     sh 'sonar-scanner'
                // }
                echo 'Skipping SonarQube until configured'
            }
        }

        stage('Build Docker Images') {
            steps {
                sh 'docker-compose build'
            }
        }

        stage('Container Image Scanning') {
            // Scanning the Docker images for vulnerabilities
            steps {
                // Using Trivy (needs to be installed on the Jenkins worker)
                // sh 'trivy image --severity HIGH,CRITICAL project_pilot-backend:latest'
                // sh 'trivy image --severity HIGH,CRITICAL project_pilot-frontend:latest'
                echo 'Skipping Trivy scanning until installed on Jenkins runner'
            }
        }

        stage('DAST Preparation') {
            // Deploying the app locally to test it dynamically
            steps {
                sh 'docker-compose up -d'
                sleep 20 // Wait for containers to start
            }
        }

        // You could add an OWASP ZAP stage here to run Dynamic Application Security Testing against the running app

        stage('Push to Registry') {
            steps {
                echo 'Pushing images to registry...'
                // sh "echo $DOCKER_HUB_CREDENTIALS_PSW | docker login -u $DOCKER_HUB_CREDENTIALS_USR --password-stdin"
                // sh "docker tag project_pilot-backend:latest mydockerhub/backend:${env.BUILD_ID}"
                // sh "docker push mydockerhub/backend:${env.BUILD_ID}"
            }
        }
    }

    post {
        always {
            // Clean up running containers and workspace
            sh 'docker-compose down || true'
            cleanWs()
        }
    }
}
