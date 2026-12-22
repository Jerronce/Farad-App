import {github,product} from './core.mjs';
const [id]=process.argv.slice(2),p=product(id,process.env.GITHUB_REPOSITORY);
if(process.env.GITHUB_EVENT_NAME!=='push'||process.env.GITHUB_REF_NAME!==p.branch||!/^\d+$/.test(process.env.GITHUB_RUN_ID||''))throw Error('Notification is not from a trusted release branch');
const title=`Release checks failed: ${id}`,url=`https://github.com/${p.repository}/actions/runs/${process.env.GITHUB_RUN_ID}`;
const issues=await github(`repos/${p.repository}/issues?state=open&per_page=100`),existing=issues.find(i=>i.title===title&&!i.pull_request);
const body=`Automated release checks failed. Production was not automatically published.\n\nReview the [GitHub Actions run](${url}).\n\nThis notification contains build metadata only, not customer data or logs.`;
if(existing)await github(`repos/${p.repository}/issues/${existing.number}/comments`,{method:'POST',body:JSON.stringify({body}),headers:{'content-type':'application/json'}});
else await github(`repos/${p.repository}/issues`,{method:'POST',body:JSON.stringify({title,body}),headers:{'content-type':'application/json'}});
