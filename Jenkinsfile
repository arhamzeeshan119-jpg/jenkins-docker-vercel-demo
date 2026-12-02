pipeline {
  agent any

  // Check Git for new commits every minute
  triggers { pollSCM('* * * * *') }

  options { timeout(time: 20, unit: 'MINUTES') }

  environment {
    IMAGE = 'jdv-demo'
  }

  stages {
    stage('Checkout') {
      steps { checkout scm }
    }

    stage('Install Dependencies') {
      steps { sh 'docker build --target deps -t $IMAGE:deps .' }
    }

    stage('Test') {
      steps { sh 'docker build --target test -t $IMAGE:test .' }
    }

    stage('Build Docker Image') {
      steps { sh 'docker build --target runtime --build-arg BUILD_NUMBER=$BUILD_NUMBER -t $IMAGE:$BUILD_NUMBER -t $IMAGE:latest .' }
    }

    // Take the finished website OUT of the Docker image that was just built
    stage('Extract Site from Image') {
      steps {
        sh '''
          docker rm -f site-extract || true
          docker create --name site-extract $IMAGE:$BUILD_NUMBER
          rm -rf site && mkdir -p site
          docker cp site-extract:/usr/share/nginx/html/. site/
          docker rm site-extract
          ls -la site
        '''
      }
    }

    // Vercel hosts websites, not Docker images, so we deploy the files taken from the image
    stage('Deploy to Vercel') {
      when { expression { env.GIT_BRANCH == null || env.GIT_BRANCH.endsWith('/main') || env.GIT_BRANCH == 'main' } }
      environment {
        VERCEL_TOKEN      = credentials('vercel-token')
        VERCEL_ORG_ID     = credentials('vercel-org-id')
        VERCEL_PROJECT_ID = credentials('vercel-project-id')
      }
      steps {
        sh '''
          vercel pull --yes --environment=production --token=$VERCEL_TOKEN
          rm -rf .vercel/output
          mkdir -p .vercel/output/static
          cp -r site/. .vercel/output/static/
          echo '{"version":3}' > .vercel/output/config.json
          vercel deploy --prebuilt --prod --token=$VERCEL_TOKEN
        '''
      }
    }
  }

  post {
    success { echo 'Pipeline succeeded' }
    failure { echo 'Pipeline FAILED - open the red stage and read the log' }
  }
}
