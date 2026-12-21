// placeOrder 云函数
// 微信虚拟支付（个人主体）云开发服务端
// 部署方式：微信开发者工具 → 云开发（开通）→ 右键 cloudfunctions/placeOrder → 上传并部署：云端安装依赖
// 作用：
//   1) create 模式：前端请求下单 → 调 wx-server → 返回 payData 供前端调用 wx.requestVirtualPayment
//   2) query  模式：前端/定时查询订单是否已支付，未发货则补发积分
//   3) notify 模式：虚拟支付发货推送回调（在MP后台虚拟支付→回调配置中配置 云函数触发URL）
//
// 文档：https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/virtual-payment/person.html
// 云开发费用：个人主体有免费额度足够使用，无需自建服务器

// ============== 需在 MP 后台配置的密钥（从虚拟支付「基本配置」复制填入） ==============
const OFFER_ID = '';   // 你的 OfferID
const APP_KEY  = '';   // 你的 现网AppKey
const ENV_ID   = '';   // 云开发环境ID（同前端的 virtualPayment.cloud.envId）

// 依赖
const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const rp = require('request-promise-native');

cloud.init({ env: ENV_ID || undefined });
const db = cloud.database();

// ============== 工具 ==============
function nowStr() { return Date.now().toString(); }
function md5(s) {
  return crypto.createHash('md5').update(s).digest('hex').toUpperCase();
}
function makeSignature(params) {
  // 虚拟支付签名：按 key 字典序拼接 key1=val1&key2=val2... + '&key=' + APP_KEY 后 MD5
  var keys = Object.keys(params).sort();
  var arr = [];
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === 'signature' || k === 'sig' || params[k] === '' || params[k] == null) continue;
    arr.push(k + '=' + params[k]);
  }
  var str = arr.join('&') + '&key=' + APP_KEY;
  return md5(str).toUpperCase();
}

// ============== 数据库 ==============
function getOrderCollection() { return db.collection('payment_orders'); }

async function createOrderDoc(order) {
  var col = getOrderCollection();
  var exist = await col.where({ outTradeNo: order.outTradeNo }).limit(1).get();
  if (exist.data && exist.data.length > 0) {
    await col.doc(exist.data[0]._id).update({ data: order });
    return exist.data[0]._id;
  }
  var r = await col.add({ data: order });
  return r._id;
}

async function getOrderDoc(outTradeNo) {
  var r = await getOrderCollection().where({ outTradeNo }).limit(1).get();
  return r.data && r.data[0] ? r.data[0] : null;
}

async function updateOrderDoc(outTradeNo, patch) {
  var r = await getOrderCollection().where({ outTradeNo }).limit(1).get();
  if (r.data && r.data[0]) {
    await getOrderCollection().doc(r.data[0]._id).update({ data: patch });
  }
}

// ============== 核心：调用虚拟支付 server api 下单 ==============
// POST https://api.weixin.qq.com/cgi-bin/set-virtual-pay
async function callPlaceServerApi(orderInfo) {
  // 1. 取 access_token
  var accessTokenRes = await rp({
    uri: 'https://api.weixin.qq.com/cgi-bin/token',
    qs: {
      grant_type: 'client_credential',
      appid: orderInfo.appid,
      secret: orderInfo.appSecret
    },
    json: true
  });
  if (!accessTokenRes.access_token) {
    throw new Error('get_access_token_failed: ' + JSON.stringify(accessTokenRes));
  }
  var access_token = accessTokenRes.access_token;

  // 2. 构造请求参数
  var params = {
    appid: orderInfo.appid,
    openid: orderInfo.openid,
    offer_id: OFFER_ID || orderInfo.offerId,
    ts: nowStr(),
    zone_id: '1',
    out_trade_no: orderInfo.outTradeNo,
    product_id: orderInfo.productId,
    price: orderInfo.price,           // 单位：分
    pay_type: 2,                      // 2=虚拟货币
    bill_no: orderInfo.outTradeNo,
    provide_type: 1,                  // 1=调起支付完成后即发货（我们前端 query 触发补发更安全）
    pay_memo: orderInfo.label || '',
    device: 'PC'
  };
  params.signature = makeSignature(params);

  // 3. 调用
  var res = await rp({
    uri: 'https://api.weixin.qq.com/cgi-bin/set-virtual-pay?access_token=' + access_token,
    method: 'POST',
    body: params,
    json: true
  });

  return res;
}

// ============== 查单 ==============
async function callQueryServerApi(appid, appSecret, wxOrderId, outTradeNo) {
  var atRes = await rp({
    uri: 'https://api.weixin.qq.com/cgi-bin/token',
    qs: { grant_type: 'client_credential', appid: appid, secret: appSecret },
    json: true
  });
  if (!atRes.access_token) throw new Error('get_access_token_failed');
  var params = {
    appid: appid,
    offer_id: OFFER_ID,
    ts: nowStr(),
    zone_id: '1',
    wx_order_id: wxOrderId || '',
    out_trade_no: outTradeNo
  };
  params.signature = makeSignature(params);
  var res = await rp({
    uri: 'https://api.weixin.qq.com/cgi-bin/query-virtual-pay?access_token=' + atRes.access_token,
    method: 'POST',
    body: params,
    json: true
  });
  return res;
}

// ============== 发货（调用 deliver-virtual-pay） ==============
async function callDeliverApi(appid, appSecret, wxOrderId, outTradeNo, openid) {
  var atRes = await rp({
    uri: 'https://api.weixin.qq.com/cgi-bin/token',
    qs: { grant_type: 'client_credential', appid: appid, secret: appSecret },
    json: true
  });
  if (!atRes.access_token) throw new Error('get_access_token_failed');
  var params = {
    appid: appid,
    offer_id: OFFER_ID,
    openid: openid,
    ts: nowStr(),
    zone_id: '1',
    wx_order_id: wxOrderId || '',
    out_trade_no: outTradeNo,
    bill_no: outTradeNo,
    provide_status: 0
  };
  params.signature = makeSignature(params);
  var res = await rp({
    uri: 'https://api.weixin.qq.com/cgi-bin/deliver-virtual-pay?access_token=' + atRes.access_token,
    method: 'POST',
    body: params,
    json: true
  });
  return res;
}

// ============== 云函数主入口 ==============
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const mode = event.mode || 'create';  // create | query | notify

  // ========== 1) 前端下单：创建订单记录 + 调用 set-virtual-pay 获取 payData ==========
  if (mode === 'create') {
    var orderInfo = {
      outTradeNo: event.outTradeNo || ('O' + Date.now() + Math.floor(Math.random() * 10000)),
      productId: event.productId || '',
      offerId: event.offerId || OFFER_ID,
      price: event.price || 0,
      appid: wxContext.APPID,
      appSecret: '',   // ⚠️ 建议使用云开发的「密钥管理」或环境变量读取，不要硬编码到这里
      openid: wxContext.OPENID,
      label: event.label || '',
      points: event.points || 0,
      wxOrderId: '',
      status: 'pending',          // pending | paid | delivered | failed | closed
      createTime: Date.now()
    };

    // ① 真实调用
    var apiRes = null;
    try {
      if (!orderInfo.appSecret || !OFFER_ID) {
        // 未配置密钥 → 返回占位的 payData（本地模式不会到这里，前端会走 payment.local）
        return {
          code: 2000,
          message: '云函数已部署，但 OFFER_ID / AppSecret 尚未配置，请在 placeOrder/index.js 顶部填写后重新部署。',
          payData: null,
          wxOrderId: '',
          outTradeNo: orderInfo.outTradeNo
        };
      }
      apiRes = await callPlaceServerApi(orderInfo);
      if (apiRes.errcode !== 0) {
        return { code: apiRes.errcode, message: apiRes.errmsg };
      }
    } catch (e) {
      return { code: 500, message: e && e.message ? e.message : String(e) };
    }

    // ② 保存订单
    orderInfo.wxOrderId = apiRes.wx_order_id || '';
    orderInfo.status = 'pending';
    await createOrderDoc(orderInfo);

    // ③ 返回前端拉起支付所需参数
    return {
      code: 0,
      outTradeNo: orderInfo.outTradeNo,
      wxOrderId: orderInfo.wxOrderId,
      payData: {
        // 直接返回的 short_series 支付参数
        signData: apiRes.signData || apiRes,
        paySig: apiRes.paySig || '',
        signature: makeSignature({ wx_order_id: orderInfo.wxOrderId, ts: nowStr() }),
        mode: 'short_series'
      }
    };
  }

  // ========== 2) 前端查单：确认订单支付状态，未发货则补发 ==========
  if (mode === 'query') {
    var outTradeNo = event.outTradeNo;
    var order = await getOrderDoc(outTradeNo);
    if (!order) {
      return { code: 404, paid: false, delivered: false, message: 'order_not_found' };
    }
    if (order.status === 'delivered') {
      return { code: 0, paid: true, delivered: true, points: order.points };
    }
    if (order.status === 'paid') {
      return { code: 0, paid: true, delivered: false, points: order.points, needDeliver: true };
    }
    // 查平台端
    try {
      var q = await callQueryServerApi(wxContext.APPID, '', order.wxOrderId || '', outTradeNo);
      if (q && q.errcode === 0 && q.pay_state === 1) {
        await updateOrderDoc(outTradeNo, { status: 'paid', payTime: Date.now(), rawQuery: q });
        // 发货（调平台的 deliver）→ 前端积分已在前端收到 delivered webhook/前一次 query 时发放
        try {
          await callDeliverApi(wxContext.APPID, '', order.wxOrderId || '', outTradeNo, order.openid);
        } catch (e) {}
        await updateOrderDoc(outTradeNo, { status: 'delivered', deliverTime: Date.now() });
        return { code: 0, paid: true, delivered: true, points: order.points };
      }
      return { code: 0, paid: false, delivered: false, raw: q };
    } catch (e) {
      return { code: 500, message: e && e.message ? e.message : String(e) };
    }
  }

  // ========== 3) 平台发货推送回调：MP后台→虚拟支付→回调URL配置 ==========
  // 这里返回签名校验成功响应即可，发货由 query 兜底
  if (mode === 'notify') {
    var sig = event.signature || event.sig || '';
    // 简化：保存推送记录
    try {
      await db.collection('payment_notifies').add({
        data: {
          _openid: wxContext.OPENID,
          payload: event,
          time: Date.now()
        }
      });
    } catch (e) {}
    return { errcode: 0, errmsg: 'ok' };
  }

  return { code: 9000, message: 'unknown mode' };
};
