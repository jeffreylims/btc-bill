import { ADMIN_SESSION_COOKIE } from '@server/modules/admin/admin-cookie';

/**
 * 主站页面注入的隔离自检脚本：只读 document.cookie，确认读不到后台会话 Cookie。
 * 结果挂到 window.__ADMIN_COOKIE_ISOLATION__，可在控制台或自动化里断言 ok === true。
 */
export const buildIsolationCheckScript = (): string => {
  const cookieName = JSON.stringify(ADMIN_SESSION_COOKIE);
  return [
    '<script>',
    '(function () {',
    `  var name = ${cookieName};`,
    '  var found = document.cookie.split(";").some(function (item) {',
    '    return item.trim().indexOf(name + "=") === 0;',
    '  });',
    '  window.__ADMIN_COOKIE_ISOLATION__ = {',
    '    cookieName: name,',
    '    host: location.host,',
    '    found: found,',
    '    ok: found === false,',
    '    checkedAt: new Date().toISOString()',
    '  };',
    '})();',
    '</script>',
  ].join('\n');
};

/** 把自检脚本插到 </head> 之前；没有 head 就插到文档开头，保证一定执行 */
export const injectIsolationCheck = (html: string): string => {
  const script = buildIsolationCheckScript();
  const headClose = html.indexOf('</head>');
  if (headClose >= 0) {
    return `${html.slice(0, headClose)}${script}\n${html.slice(headClose)}`;
  }
  return `${script}\n${html}`;
};
