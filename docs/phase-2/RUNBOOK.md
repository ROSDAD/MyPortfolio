# Phase 2 runbook: AWS hosting

The site moves from GitHub Pages to **S3 + CloudFront**, and the contact form moves from EmailJS to **API Gateway → Lambda → SES**. Everything is one CDK stack, `Portfolio`, in us-east-1 (account 985534176896), defined in [`infra/`](../../infra).

DNS stays at Namecheap. The live site keeps running on GitHub Pages until the last step, and that step can be undone.

## What exists

| Piece | Where |
|---|---|
| Private S3 bucket, one folder per deploy: `releases/<commit>/` | `SiteBucket` |
| CloudFront: HTTPS, security headers, apex → www redirect | `Site` + `ViewerRequest` function |
| `current` key choosing the release CloudFront serves | `Releases` (CloudFront KeyValueStore) |
| `POST /contact`, throttled to 2 req/s, burst 5 | `Api` (HTTP API) → `ContactFn` (Lambda) |
| Per-IP limit (3/hour) and global cap (50/day), auto-expiring | `RateLimits` (DynamoDB) |
| Email from `noreply@roshandadlani.com` to `roshanportfolio28@gmail.com` | SES identities |
| Turnstile secret | SSM `/portfolio/turnstile-secret` (created by hand, never in code) |
| $10/month budget; emails at $5 actual, $10 actual, $10 forecast | `MonthlyBudget` |
| GitHub deploy role, trusted only for the `aws-production` environment | `GitHubOidc` + `GitHubDeployRole` |

Workflows:

- [`deploy-aws.yml`](../../.github/workflows/deploy-aws.yml): on merge to master, builds, uploads a release, switches CloudFront to it, checks it, and keeps the last 5 releases.
- [`rollback.yml`](../../.github/workflows/rollback.yml): switches CloudFront back to an earlier release.
- [`deploy-infra.yml`](../../.github/workflows/deploy-infra.yml): applies `infra/` changes after they merge.
- [`ci.yml`](../../.github/workflows/ci.yml): also typechecks, tests and synthesizes the stack on every PR.

## 1. First deploy (from this machine)

```sh
cd infra
npm ci
npx cdk bootstrap aws://985534176896/us-east-1   # once per account/region
npx cdk diff
npx cdk deploy
```

The deploy prints these outputs: `ContactApiUrl`, `DeployRoleArn`, `DistributionDomain`, and three `DkimRecord` values.

Then:

1. **Gmail:** click the "Amazon Web Services – Email Address Verification Request" link sent to roshanportfolio28@gmail.com.
2. **Namecheap → Advanced DNS:** add the three DKIM records as CNAMEs. Namecheap appends the domain itself, so drop the trailing `.roshandadlani.com` from each host. Your MX and SPF records stay untouched.
3. **Cloudflare → Turnstile → your site → Hostnames:** add the `DistributionDomain` value (`dxxxx.cloudfront.net`) so the form works there during testing.
4. **GitHub → Settings → Environments:** create `aws-production` and limit it to the `master` branch.
5. **GitHub → Settings → Secrets and variables → Actions → Variables:** add two repository variables. Neither is a secret.
   - `AWS_DEPLOY_ROLE_ARN` = the `DeployRoleArn` output.
   - `CONTACT_API_URL` = the `ContactApiUrl` output.
6. Run **Deploy to AWS** from the Actions tab, or merge to master. Open `https://<DistributionDomain>/`, which should show the site.

## 2. Acceptance (before touching www)

- [ ] Site works on `https://<DistributionDomain>/`. `/release.txt` shows the deployed commit.
- [ ] Contact form on that URL delivers to Gmail. Reply-To is the sender's address.
- [ ] A fourth message from the same network within an hour gets "Too many messages".
- [ ] **Rollback tested:** run **Roll back AWS site** with the previous commit SHA, confirm `/release.txt` changes, then roll forward again.
- [ ] No AWS keys in GitHub. Only the two variables above.

## 3. Switch www to AWS (last step, reversible)

1. In `infra/cdk.json`, set `"customDomain": true`. Then run `npx cdk deploy` from this machine.
2. The deploy waits at the certificate. Find the validation CNAME in the AWS console under Certificate Manager (us-east-1) → the pending certificate → Domains. There is one record each for `www` and the apex, and they may be identical. Add them in Namecheap. Validation takes a few minutes.
3. Once the deploy finishes, in Namecheap:
   - `www`: change the CNAME from `rosdad.github.io` to the `DistributionDomain`.
   - `@`: replace the four GitHub A records with an **ALIAS** record → `DistributionDomain`.
4. Check `https://www.roshandadlani.com/release.txt`, and check that `http://roshandadlani.com` redirects to `https://www.roshandadlani.com`.
5. Commit the `cdk.json` change. Then delete `.github/workflows/pages.yml` and turn off GitHub Pages in the repo settings.

**To undo:** point `www` back to `rosdad.github.io`, and restore the four A records: 185.199.108.153, 185.199.109.153, 185.199.110.153 and 185.199.111.153.

## Rollback

Actions → **Roll back AWS site** → paste a full commit SHA from an earlier **Deploy to AWS** run. Only the last 5 releases are kept. It takes effect in seconds, and no rebuild is needed.

From a terminal:

```sh
aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn <ReleasesKvsArn> --query ETag --output text
aws cloudfront-keyvaluestore put-key --kvs-arn <ReleasesKvsArn> --key current --value <sha> --if-match <etag>
```

## Remove everything

```sh
cd infra && npx cdk destroy
```

This deletes the bucket (with its files), the distribution, the API, the table, the identities, the budget and the deploy role. Two things remain: the SSM secret and the CDK bootstrap stack (`CDKToolkit`). Delete them by hand if wanted. Put DNS back to GitHub Pages first (see "To undo" above).
