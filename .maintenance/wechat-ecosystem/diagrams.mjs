// Run with Node from any directory to regenerate the diagrams beside the articles.
import { writeFileSync } from 'node:fs';

const destination = new URL('../../public/wechat/', import.meta.url);
const ink = '#1b4438';
const outline = '#729588';
const paper = '#fafcfb';
const fill = '#e4f1eb';
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

function label(x, y, value, size = 21, align = 'start', bold = false) {
  return `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" font-weight="${bold ? 650 : 450}">${escape(value)}</text>`;
}
function box(x, y, w, h, title, detail, tone = 'white') {
  return `<g class="node"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${tone}" stroke="${outline}"/>` +
    label(x+w/2, y+(detail ? h/2-3 : h/2+7), title, 22, 'middle', true) +
    (detail ? label(x+w/2, y+h/2+25, detail, 18, 'middle') : '') + '</g>';
}
function arrow(path, dashed = false) {
  return `<path d="${path}" fill="none" stroke="${outline}" stroke-width="2" ${dashed ? 'stroke-dasharray="6 4"' : ''} marker-end="url(#end)"/>`;
}
function save(file, title, desc, h, parts) {
  writeFileSync(new URL(file+'.svg', destination), [
    `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${h}" viewBox="0 0 760 ${h}" role="img" aria-labelledby="t d">`,
    `<title id="t">${escape(title)}</title><desc id="d">${escape(desc)}</desc>`,
    `<defs><marker id="end" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8Z" fill="${outline}"/></marker></defs>`,
    `<rect width="760" height="${h}" fill="${paper}"/><g fill="${ink}" font-family="system-ui,'PingFang SC','Microsoft YaHei',sans-serif">`,
    label(24, 40, title, 27, 'start', true), ...parts, '</g></svg>',''
  ].join('\n'));
}

function routes(file, title, description, headers, rows, note) {
  const parts = [label(24,82,headers[0],18), label(358,82,headers[1],18)];
  rows.forEach(([task, result, detail], index) => {
    const y = 96 + index*94;
    parts.push(box(24,y,240,72,task), arrow(`M264 ${y+36}H350`), box(350,y,386,72,result,detail,index===1?fill:'white'));
  });
  const end = 99 + rows.length*94;
  save(file,title,description,end+40,[...parts,label(24,end+8,note,17)]);
}

routes('ecosystem-map','微信业务由谁处理','平台原生功能与自建服务各有记录系统。',['顾客完成的动作','处理动作并保存记录的一方'],[
  ['看公告、看直播','公众号或视频号','运营者在平台发布内容'],
  ['选时段、查预约','门店小程序与预约后台','门店服务端保存名额和预约'],
  ['在小店购买实物','微信小店','商家在小店处理订单与售后'],
  ['向自建应用付款','微信支付与商户后台','商户核实交易后更新预约单']
],'跨入口识别会员时，再通过开放平台关联应用。');

routes('capability-selection','从业务需求找到开发入口','同一需求可以组合原生入口、身份、交易和后端。',['项目需要什么','首先接入的能力'],[
  ['发布内容或经营实物','公众号、视频号、微信小店','先在对应后台完成发布或商品上架'],
  ['提供预约、会员等服务','小程序或微信内网页','接入云函数、云托管或已有业务服务'],
  ['让会员在电脑上登录','开放平台网站应用','配置授权域名，服务端完成登录'],
  ['在自建应用中收款','微信支付商户平台','按实际运行环境开通支付产品']
],'仅需发文或在小店后台处理订单时，可以直接使用平台提供的功能。');

const approval = [];
for (const [index, action, result] of [
  [1, '提交网站应用', '在开放平台填报官网与登录场景'],
  [2, '核对两项结果', '应用审核通过，微信登录权限获批'],
  [3, '验证网站登录', '配置回调域名，扫码后回到网站']
]) {
  const y = 92 + (index - 1) * 92;
  if (index < 3) approval.push(arrow(`M59 ${y+22}v48`));
  approval.push(`<circle cx="59" cy="${y}" r="22" fill="${fill}" stroke="${outline}"/>`,
    label(59, y+9, String(index), 26, 'middle', true),
    label(106, y+9, action, 30, 'start', true),
    label(317, y+9, result, 27));
}
save('website-login-approval','从网站申请到扫码登录','从上往下依次完成申请、核对审批结果和实际扫码。',322,approval);

const identity=[];
for(const [i,title,first,second,third,last] of [
  [0,'网站应用','网站请求微信登录','用户确认后返回 code','网站验证 state 后换取身份','网站 AppID + openid'],
  [1,'小程序','小程序调用 wx.login','客户端将 code 发给后端','后端调用 code2Session','小程序 AppID + openid']
]){
  const x=24+i*380;
  identity.push(label(x+165,83,title,22,'middle',true));
  [first,second,third,last].forEach((s,j)=>{
    const y=98+j*78;
    identity.push(box(x,y,332,56,s,'',j===3?fill:'white'));
    if(j<3) identity.push(arrow(`M${x+166} ${y+56}v22`));
  });
}
identity.push(arrow('M190 388V425'),arrow('M570 388V425'),box(24,425,712,78,'按应用内标识查找业务账号','跨应用时使用同一开放平台的 UnionID，或验证原会员账号',fill));
save('identity-and-login','两种登录如何关联同一位会员','两种应用各自换取身份，在服务端关联业务会员。',526,identity);

function sequence(file,title,roles,messages,footer) {
  const parts=[], centers=[118,380,642], top=63;
  roles.forEach((r,i)=>{
    const x=centers[i];
    parts.push(box(x-103,top,206,52,r,'',i===1?fill:'white'),
      `<path d="M${x} 115v${messages.length*55+16}" stroke="${outline}" stroke-dasharray="4 5"/>`);
  });
  messages.forEach(([from,to,s,back],i)=>{
    const x=centers[from],u=centers[to],y=165+i*55;
    parts.push(`<g paint-order="stroke" stroke="${paper}" stroke-width="5">${label((x+u)/2,y-9,s,18,'middle')}</g>`,arrow(`M${x} ${y}H${u}`,back));
  });
  const end=160+messages.length*55;
  save(file,title,footer,end+29,[...parts,label(24,end+3,footer,17)]);
}

sequence('payment-order-flow','一笔小程序订单如何确认收款',['顾客的小程序','商户服务端','微信支付'],[
  [0,1,'提交预约编号'],[1,2,'校验价格后下单'],[2,1,'返回 prepay_id',true],
  [1,0,'返回商户签名参数',true],[0,2,'调起收银台，顾客确认付款'],
  [2,1,'发送支付成功通知'],[1,2,'核验并记录后应答',true],[0,1,'重开预约页，查询结果']
],'通知延迟时，商户服务端主动查单；查到成功后走同一入账流程。');

sequence('account-events','一次菜单点击如何到达预约服务',['顾客的微信','公众号平台','门店服务端'],[
  [0,1,'点击事件型菜单'],[1,2,'推送菜单点击事件'],[2,1,'验签后返回被动回复',true],
  [1,0,'展示预约说明',true]
],'网页型菜单会直接打开网址；需要微信身份的网页再单独发起网页授权。');

routes('shop-order','小店订单与仓库如何保持一致','小店订单号贯穿详情读取、发货和售后。',['平台或顾客动作','商家仓储系统的处理'],[
  ['小店生成订单','读取订单详情','按店铺和订单号登记，核对商品规格'],
  ['订单进入待发货','创建一次拣货任务','保存任务号，重复通知仅刷新状态'],
  ['仓库实际交寄','向小店回传发货信息','保存运单号，查看平台处理结果'],
  ['顾客申请售后','查询售后单并核对退款','把退货、入库和退款分别记录']
],'未对接仓库系统时，商家可直接在小店后台处理订单与售后。');

routes('project-delivery-lifecycle','上线前如何验证顾客的预约','按测试情形检查可观察的业务结果。',['测试情形','应当观察到的结果'],[
  ['顾客第一次预约','服务端返回预约编号','用原账号重新进入后能查到同一条记录'],
  ['两人争取同一名额','只能有一条预约成功','另一位顾客可重新选择时段'],
  ['支付后关闭页面','通知或查单确认付款','再次打开预约页可以看到到账状态'],
  ['平台重复发送通知','原订单与履约任务各一条','重复通知不重复占用库存或触发发货']
],'发布后按应用、环境及业务单号查找记录，并按账单复核交易。');
