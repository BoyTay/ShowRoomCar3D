// A stand-in for VNPay's test gateway, for local work and the e2e tests: it is
// not part of the site. It signs with its own code, so it also checks ours.
//   node scripts/fake-vnpay.mjs
import { createHmac } from "node:crypto";
import { createServer } from "node:http";

const PORT = 4010;
const SITE = process.env.SITE_URL ?? "http://localhost:3000";
/** Keys of nobody: they only work with this file. */
export const FAKE_VNPAY_ENV = {
  VNPAY_TMN_CODE: "FAKE0001",
  VNPAY_HASH_SECRET: "fake-gateway-for-tests-only",
  VNPAY_PAY_URL: `http://localhost:${PORT}/pay`,
  VNPAY_API_URL: `http://localhost:${PORT}/api`,
};

const SECRET = FAKE_VNPAY_ENV.VNPAY_HASH_SECRET;
const hash = (data) =>
  createHmac("sha512", SECRET).update(data, "utf8").digest("hex");
const query = (params) =>
  new URLSearchParams(
    Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)),
  ).toString();
const signed = (params) => {
  const data = query(params);
  return `${data}&vnp_SecureHash=${hash(data)}`;
};

/** What happened to each payment, by reference. */
const payments = new Map();
let number = 14_000_000;

function payPage(params) {
  const { vnp_SecureHash, ...rest } = params;
  if (hash(query(rest)) !== vnp_SecureHash) return null;
  payments.set(rest.vnp_TxnRef, { request: rest, status: "01", no: "0" });
  const button = (how, label) =>
    `<button name="how" value="${how}">${label}</button>`;
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Cổng giả</title>
<h1>Cổng thanh toán giả</h1><p>Số tiền: <b>${Number(rest.vnp_Amount) / 100}</b></p>
<form method="post" action="/done?ref=${encodeURIComponent(rest.vnp_TxnRef)}">
${button("pay", "Trả tiền")} ${button("quiet", "Trả tiền, không báo về")} ${button("stuck", "Trả tiền, từ chối hoàn lần đầu")} ${button("cancel", "Hủy giao dịch")}
</form></html>`;
}

async function finish(ref, how) {
  const payment = payments.get(ref);
  const paid = how !== "cancel";
  payment.status = paid ? "00" : "02";
  payment.no = String(++number);
  payment.refusals = how === "stuck" ? 1 : 0;
  const { request } = payment;
  const result = signed({
    vnp_Amount: request.vnp_Amount,
    vnp_BankCode: "NCB",
    vnp_OrderInfo: request.vnp_OrderInfo,
    vnp_PayDate: request.vnp_CreateDate,
    vnp_ResponseCode: paid ? "00" : "24",
    vnp_TmnCode: request.vnp_TmnCode,
    vnp_TransactionNo: payment.no,
    vnp_TransactionStatus: payment.status,
    vnp_TxnRef: ref,
  });
  if (how !== "quiet") {
    const answer = await fetch(`${SITE}/api/payments/webhook/vnpay?${result}`);
    console.log("ipn", ref, await answer.text());
  }
  return `${request.vnp_ReturnUrl}?${result}`;
}

function answerQuery(body) {
  const payment = payments.get(body.vnp_TxnRef);
  const asked = [
    body.vnp_RequestId,
    body.vnp_Version,
    body.vnp_Command,
    body.vnp_TmnCode,
    body.vnp_TxnRef,
    body.vnp_TransactionDate,
    body.vnp_CreateDate,
    body.vnp_IpAddr,
    body.vnp_OrderInfo,
  ].join("|");
  if (hash(asked) !== body.vnp_SecureHash) return { vnp_ResponseCode: "97" };
  if (payment?.request.vnp_CreateDate !== body.vnp_TransactionDate)
    return { vnp_ResponseCode: "91" };
  const answer = {
    vnp_ResponseId: body.vnp_RequestId,
    vnp_Command: "querydr",
    vnp_ResponseCode: "00",
    vnp_Message: "QueryDR Success",
    vnp_TmnCode: body.vnp_TmnCode,
    vnp_TxnRef: body.vnp_TxnRef,
    vnp_Amount: payment.request.vnp_Amount,
    vnp_BankCode: "NCB",
    vnp_PayDate: payment.request.vnp_CreateDate,
    vnp_TransactionNo: payment.no,
    vnp_TransactionType: "01",
    vnp_TransactionStatus: payment.status,
    vnp_OrderInfo: payment.request.vnp_OrderInfo,
    vnp_PromotionCode: "",
    vnp_PromotionAmount: "",
  };
  return {
    ...answer,
    vnp_SecureHash: hash(Object.values(answer).join("|")),
  };
}

function answerRefund(body) {
  const payment = payments.get(body.vnp_TxnRef);
  const asked = [
    body.vnp_RequestId,
    body.vnp_Version,
    body.vnp_Command,
    body.vnp_TmnCode,
    body.vnp_TransactionType,
    body.vnp_TxnRef,
    body.vnp_Amount,
    body.vnp_TransactionNo,
    body.vnp_TransactionDate,
    body.vnp_CreateBy,
    body.vnp_CreateDate,
    body.vnp_IpAddr,
    body.vnp_OrderInfo,
  ].join("|");
  if (hash(asked) !== body.vnp_SecureHash) return { vnp_ResponseCode: "97" };
  if (
    payment?.request.vnp_CreateDate !== body.vnp_TransactionDate ||
    payment.request.vnp_Amount !== body.vnp_Amount ||
    payment.no !== body.vnp_TransactionNo
  )
    return { vnp_ResponseCode: "91" };
  if (payment.status !== "00") return { vnp_ResponseCode: "95" };
  if (payment.refunded) return { vnp_ResponseCode: "94" };
  if (payment.refusals-- > 0) return { vnp_ResponseCode: "99" };
  payment.refunded = true;
  const answer = {
    vnp_ResponseId: body.vnp_RequestId,
    vnp_Command: "refund",
    vnp_ResponseCode: "00",
    vnp_Message: "Refund success",
    vnp_TmnCode: body.vnp_TmnCode,
    vnp_TxnRef: body.vnp_TxnRef,
    vnp_Amount: body.vnp_Amount,
    vnp_BankCode: "NCB",
    vnp_PayDate: body.vnp_CreateDate,
    vnp_TransactionNo: String(++number),
    vnp_TransactionType: "02",
    vnp_TransactionStatus: "05",
    vnp_OrderInfo: body.vnp_OrderInfo,
  };
  return {
    ...answer,
    vnp_SecureHash: hash(Object.values(answer).join("|")),
  };
}

async function handle(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let body = "";
  for await (const chunk of req) body += chunk;
  if (url.pathname === "/pay") {
    const page = payPage(Object.fromEntries(url.searchParams));
    res.writeHead(page ? 200 : 400, {
      "Content-Type": "text/html; charset=utf-8",
    });
    res.end(page ?? "Sai chữ ký");
  } else if (url.pathname === "/done" && req.method === "POST") {
    const how = new URLSearchParams(body).get("how");
    const location = await finish(url.searchParams.get("ref"), how);
    res.writeHead(303, { Location: location }).end();
  } else if (url.pathname === "/api" && req.method === "POST") {
    res.writeHead(200, { "Content-Type": "application/json" });
    const asked = JSON.parse(body);
    const answer = asked.vnp_Command === "refund" ? answerRefund : answerQuery;
    res.end(JSON.stringify(answer(asked)));
  } else {
    res.writeHead(url.pathname === "/" ? 200 : 404).end("fake gateway");
  }
}

if (process.argv[1]?.endsWith("fake-vnpay.mjs")) {
  createServer((req, res) => {
    handle(req, res).catch((error) => {
      console.error(error);
      res.writeHead(500).end();
    });
  }).listen(PORT, "localhost", () =>
    console.log(`fake gateway: http://localhost:${PORT}`),
  );
}
