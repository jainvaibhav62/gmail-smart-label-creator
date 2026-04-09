export async function getGmailToken(interactive = true): Promise<string> {
  try {
    const token = await chrome.identity.getAuthToken({ interactive });
    if (!token.token) {
      throw new Error('No token returned from chrome.identity');
    }
    return token.token;
  } catch (error) {
    console.error('[auth] Failed to get Gmail token', error);
    throw error;
  }
}

export async function revokeToken(): Promise<void> {
  try {
    const token = await chrome.identity.getAuthToken({ interactive: false });
    if (token.token) {
      await chrome.identity.removeCachedAuthToken({ token: token.token });
      await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token.token}`);
    }
  } catch (error) {
    console.error('[auth] Failed to revoke token', error);
    throw error;
  }
}

export async function refreshToken(): Promise<string> {
  try {
    const oldToken = await chrome.identity.getAuthToken({ interactive: false });
    if (oldToken.token) {
      await chrome.identity.removeCachedAuthToken({ token: oldToken.token });
    }
    return await getGmailToken(false);
  } catch (error) {
    console.error('[auth] Failed to refresh token', error);
    throw error;
  }
}
