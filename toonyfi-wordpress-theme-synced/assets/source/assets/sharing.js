const shareUrl = new URL('/', location.origin).href;
const shareText = 'Turn your photos into wearable cartoons with Toonyfi.';

export async function requestShare() {
  if (!navigator.share) return false;
  try {
    await navigator.share({ title: 'Toonyfi', text: shareText, url: shareUrl });
    return true;
  } catch (error) { return error.name === 'AbortError'; }
}

export function mountShare(panel, privatePreview = false) {
  panel.innerHTML = '<label for="share-url">Site link</label><input id="share-url" class="share-url" readonly><div class="flow-actions"><button type="button" class="primary">Copy link</button><a class="secondary">Share by email</a></div><p class="share-status" role="status"></p>';
  const input = panel.querySelector('input');
  input.value = shareUrl;
  panel.querySelector('a').href = `mailto:?subject=Toonyfi&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;
  if (privatePreview) {
    const notice = document.createElement('p');
    notice.className = 'share-notice';
    notice.textContent = 'This private staging link opens for people who have access.';
    panel.prepend(notice);
  }
  panel.querySelector('button').onclick = async () => {
    const status = panel.querySelector('[role="status"]');
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = 'Link copied.';
    } catch {
      input.select();
      status.textContent = 'Copy the selected link.';
    }
  };
}
