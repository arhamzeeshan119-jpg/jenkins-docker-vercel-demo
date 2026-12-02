# Git -> Jenkins -> Docker -> Vercel (no GitHub Actions)

Flow:
1. You push code to GitHub.
2. Jenkins (running in Docker on your PC) notices the new commit (checks every minute).
3. Jenkins builds the project INSIDE Docker: install, test, build the Docker image.
4. The finished website is taken out of the Docker image.
5. Jenkins deploys it to Vercel.

Note: Vercel hosts websites, not Docker images, so Jenkins deploys the website files that
were built inside the Docker image. If any stage fails, nothing is deployed.

There is NO .github folder in this project, so GitHub Actions never runs.

## Stages
Checkout -> Install Dependencies -> Test -> Build Docker Image -> Extract Site from Image -> Deploy to Vercel

## 1. Check locally
    npm install
    npm test
    npm run build

## 2. Create the GitHub repository (PUBLIC)
Create an empty repo (for example jenkins-docker-vercel-demo), then:

    git init
    git add .
    git commit -m "first commit"
    git branch -M main
    git remote add origin https://github.com/YOUR-USERNAME/jenkins-docker-vercel-demo.git
    git push -u origin main

## 3. Create a Vercel project for this demo (one time)
    npm install -g vercel
    vercel login
    vercel link

Answer N to "Customize settings" and No to "Connect Git repository".
Open .vercel/project.json and copy orgId and projectId. Create a token at vercel.com/account/tokens.
(You can reuse an old Vercel project: then keep the same credentials in Jenkins.)

## 4. Start Jenkins (skip if "docker exec jenkins docker --version" already works)
    cd jenkins
    docker compose up -d --build
    docker exec jenkins docker --version
    docker exec jenkins vercel --version

Open http://localhost:9090. First time only: get the password with
    docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
Install suggested plugins and create the admin user.

## 5. Add credentials in Jenkins
Manage Jenkins -> Credentials -> System -> Global credentials -> Add Credentials.
Kind = Secret text. IDs must match exactly:

| ID                | Secret                      |
|-------------------|-----------------------------|
| vercel-token      | your Vercel token           |
| vercel-org-id     | orgId from project.json     |
| vercel-project-id | projectId from project.json |

If you already created these for an older project and this demo uses a NEW Vercel project,
edit vercel-project-id (and vercel-org-id if different).

## 6. Create the Jenkins job
New Item -> jenkins-docker-vercel -> Pipeline -> OK.
Definition = Pipeline script from SCM, SCM = Git, Repository URL = your repo URL (ends with .git),
Branch = */main, Script Path = Jenkinsfile. Save, then Build Now.

All six stages go green. Open the Production URL printed at the end of Console Output.
The page shows the Jenkins build number, proving it came from this pipeline.

From now on: push code -> Jenkins builds it within about a minute -> live site updates.

## 7. Create the errors (PowerShell, run from the project folder)
    Copy-Item errors\1-test-failure\calc.js src\calc.js -Force
    git add .
    git commit -m "error: test failure"
    git push

| # | Error               | Command                                                                | Red stage            |
|---|---------------------|------------------------------------------------------------------------|----------------------|
| 1 | Test failure        | Copy-Item errors\1-test-failure\calc.js src\calc.js -Force             | Test                 |
| 2 | Build error         | Copy-Item errors\2-build-error\build.js build.js -Force                | Build Docker Image   |
| 3 | Dependency conflict | Copy-Item errors\3-dependency-conflict\package.json package.json -Force| Install Dependencies |
| 4 | Flaky test          | Copy-Item errors\4-flaky-test\calc.test.js test\calc.test.js -Force    | Test (some runs)     |
| 5 | Infrastructure      | Copy-Item errors\5-infrastructure\Jenkinsfile Jenkinsfile -Force       | Call External Service|
| 6 | Wrong Vercel token  | Change the vercel-token credential to a wrong value, Build Now         | Deploy to Vercel     |

Expected log messages:
1. Expected: 5  Received: -1
2. SyntaxError: missing ) after argument list
3. npm error code ETARGET - No matching version found for left-pad@99.9.9
4. random failures; click Build Now several times
5. curl: (6) Could not resolve host
6. authentication / token error from Vercel (put the real token back afterwards)

Fix any error and go green again:
    git revert --no-edit HEAD
    git push

When a stage fails, Deploy to Vercel is skipped and your live site keeps the last good version.

## 8. Save a failure log
Build -> Console Output -> View as plain text -> save as .txt (training data for the analyzer).

## 9. Stop Jenkins
    cd jenkins
    docker compose down
Jenkins builds only while it is running. The live Vercel site stays online either way.

## Troubleshooting
- docker: not found in a stage -> rebuild Jenkins: docker compose build --no-cache, then docker compose up -d --force-recreate
- Could not find credentials entry with ID 'vercel-token' -> credential ID missing or misspelled
- Port 9090 in use -> change the left number in jenkins/docker-compose.yml
- Deploy skipped -> you are not on main, or an earlier stage failed (both are expected)
- Deploy error about project settings -> check vercel-org-id and vercel-project-id for extra spaces
