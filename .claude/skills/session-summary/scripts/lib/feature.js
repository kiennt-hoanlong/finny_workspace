'use strict';

function deriveFeatureName(branch) {
  if (!branch || branch === 'HEAD') return null;
  const stripped = branch.replace(/^(feature|feat|fix|bugfix|hotfix|chore|release)\//i, '');
  const name = stripped.trim();
  return name.length ? name : null;
}

module.exports = { deriveFeatureName };
