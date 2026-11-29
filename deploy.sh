#!/bin/bash
# deploy.sh — One-command GitHub Pages deployment prep
# Usage: ./deploy.sh <your-github-username> <your-repo-name>

# Ensure we're in the right directory
cd /mnt/sdcard/rebate

# Check for git user
git config --global --add safe.directory /mnt/sdcard/rebate 2>/dev/null || true

# Check for existing remote
REMOTE=$(git remote get-url origin 2>/dev/null)

if [ "$REMOTE" == "" ]; then
  if [ -n "$1" ] && [ -n "$2" ]; then
    git remote add origin "git@github.com:$1/$2.git"
    echo "Added remote: git@github.com:$1/$2.git"
  else
    echo "No GitHub remote configured."
    echo "Please run: ./deploy.sh <github-username> <repo-name>"
    echo "Or manually add a remote:"
    echo "  git remote add origin git@github.com:USERNAME/REPO.git"
    exit 1
  fi
fi

# Verify docs folder is ready
if [ ! -f docs/index.html ]; then
  echo "Missing docs/index.html — please build first"
  exit 1
fi

echo "=== Files to deploy ==="
ls -la docs/

echo ""
echo "=== Next steps ==="
echo "1. Push to GitHub:"
echo "   git add docs/ && git commit -m 'deploy' && git push origin master"
echo "2. Go to github.com/YOUR-USERNAME/YOUR-REPO/settings/pages"
echo "3. Set source to: Branch 'master' → Folder '/docs'"
echo "4. Your site will be live at https://YOUR-USERNAME.github.io/YOUR-REPO/ within 1-2 minutes!"
