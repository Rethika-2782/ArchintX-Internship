#!/usr/bin/env bash
# Runs every endpoint and every error case against a running server and prints
# the exact curl command with the real response beneath it.
# Usage: bash tests/run-curl-checks.sh   (server must already be listening)
set -u
BASE="${BASE:-http://127.0.0.1:3000}"

req() {
  local label="$1"; local method="$2"; local path="$3"; local data="${4:-}"
  local cmd="curl -s -w '\\nHTTP %{http_code}\\n' -X $method"
  if [ -n "$data" ]; then
    cmd="$cmd -H 'Content-Type: application/json' -d '$data'"
  fi
  cmd="$cmd '$BASE$path'"

  echo "=================================================================="
  echo "## $label"
  echo "------------------------------------------------------------------"
  echo "\$ $cmd"
  echo
  eval "$cmd"
  echo
}

echo "Xcelerate Hub comments API — endpoint + error-case evidence"
echo "Base URL: $BASE   Date: $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
echo

req "1. GET the post list with comment counts — expects 200" \
    GET "/posts"

req "1b. GET a post's comments (oldest first) — expects 200" \
    GET "/posts/1/comments"

req "2. GET comments of a post that does not exist — expects 404" \
    GET "/posts/999/comments"

req "3. POST a comment with a mention — expects 201" \
    POST "/posts/1/comments" \
    '{"authorId":12,"text":"Welcome @Rahul, this thread is great.","mentions":[14]}'

req "4. POST a comment without text — expects 400" \
    POST "/posts/1/comments" \
    '{"authorId":12}'

req "5. POST a comment with empty/whitespace text — expects 400" \
    POST "/posts/1/comments" \
    '{"authorId":12,"text":"   "}'

req "6. POST a comment without authorId — expects 400" \
    POST "/posts/1/comments" \
    '{"text":"No author on this one"}'

req "7. POST with mentions that is not an array — expects 400" \
    POST "/posts/1/comments" \
    '{"authorId":12,"text":"Bad mentions shape","mentions":14}'

req "8. POST to a post that does not exist — expects 404" \
    POST "/posts/999/comments" \
    '{"authorId":12,"text":"Ghost post","mentions":[]}'

req "9. POST with malformed JSON — expects 400" \
    POST "/posts/1/comments" \
    '{"authorId":12,"text":'

req "10. GET mentions on one post (?userId=12) — expects 200" \
    GET "/posts/1/comments/mentions?userId=12"

req "11. GET inner mentions with no userId — expects 400" \
    GET "/posts/1/comments/mentions"

req "12. GET inner mentions with a non-numeric userId — expects 400" \
    GET "/posts/1/comments/mentions?userId=abc"

req "13. GET inner mentions on a missing post — expects 404" \
    GET "/posts/999/comments/mentions?userId=12"

req "14. GET the global mentions feed for user 14 — expects 200" \
    GET "/users/14/mentions"

req "15. GET the global feed for a user with no mentions — expects 200 []" \
    GET "/users/999/mentions"

req "16. DELETE someone else's comment — expects 403" \
    DELETE "/comments/2" \
    '{"requesterId":11}'

req "17. DELETE a comment that does not exist — expects 404" \
    DELETE "/comments/999" \
    '{"requesterId":12}'

req "18. DELETE with no requesterId in the body — expects 400" \
    DELETE "/comments/2" \
    '{}'

req "19. DELETE your own comment — expects 200" \
    DELETE "/comments/4" \
    '{"requesterId":12}'

req "20. GET the same post again after the delete — expects 200, comment 4 gone" \
    GET "/posts/1/comments"

# Leave the database exactly as seed.json loaded it: remove the comment this run
# created in check 3 (identified by its text) so only seed data remains.
echo "=================================================================="
echo "## 21. Cleanup — delete the comment created by check 3, restoring seed state"
echo "------------------------------------------------------------------"
node -e '
const base = process.env.BASE || "http://127.0.0.1:3000";
const marker = "Welcome @Rahul, this thread is great.";
(async () => {
  const comments = await (await fetch(base + "/posts/1/comments")).json();
  for (const c of comments) {
    if (c.text === marker) {
      const res = await fetch(base + "/comments/" + c.id, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterId: c.authorId }),
      });
      console.log("deleted test comment #" + c.id + " -> HTTP " + res.status);
    }
  }
  const after = await (await fetch(base + "/posts/1/comments")).json();
  console.log("comments left on post 1: " + after.length + " (seed had 2)");
})();
'
echo
echo "=================================================================="
echo "Done."
