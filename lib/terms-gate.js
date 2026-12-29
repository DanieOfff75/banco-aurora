const EXEMPT=['/contracts','/profile','/notifications','/password','/polar/status','/polar/enroll','/polar/recover','/me','/logout'];

export function isTermsExemptPath(path,method='GET'){
 const normalized=String(path||'').replace(/^\\/api(?=\\/|$)/,'')||'/';
 if(EXEMPT.some(prefix=>normalized===prefix||normalized.startsWith(prefix+'/')))return true;
 if(method==='GET'&&(normalized==='/closures'||normalized.startsWith('/closures/')))return true;
 return false;
}
