import { ccc } from '@ckb-ccc/core';
import { JsonRpcTransformers } from '@ckb-ccc/core/advanced';

const element = id => document.getElementById(id);
async function api(path, body) {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error ?? `HTTP ${response.status}`);
  return value;
}
const config = await api('/api/config');
const client = new ccc.ClientPublicTestnet({ url: location.origin + '/rpc', scripts: config.scripts, fallbacks: [] });
let signer;
let busy = false;
let approvalId;
let checkpoint = config.checkpoint;
let balance;
element('recipient').textContent = config.recipient;

function controls() {
  element('connect').disabled = Boolean(signer) || busy;
  element('disconnect').disabled = !signer || busy;
  element('transfer').disabled = !signer || busy || Boolean(checkpoint);
}
async function event(state, message, details = {}) {
  element('notice').textContent = message;
  const item = document.createElement('li');
  item.textContent = message;
  element('activity').append(item);
  await api('/api/event', { state, message, ...details });
}
async function refreshBalance() {
  balance = await signer.getBalance();
  element('balance').textContent = `Balance ${ccc.fixedPointToString(balance)} CKB`;
}

element('connect').onclick = async () => {
  busy = true;
  controls();
  try {
    const next = await ccc.SignerJsonRpc.new(client, {
      transport: new ccc.JsonRpcTransportHttp(location.origin + '/wallet'),
      disconnectHandler: () => api('/api/disconnect', {}),
    });
    await event('connecting', 'Waiting for wallet connection approval.');
    await next.connect();
    signer = next;
    element('account').textContent = await signer.getRecommendedAddress();
    await refreshBalance();
    await event('connected', 'Devnet wallet connected.', { address: await signer.getRecommendedAddress(), balance: String(balance) });
  } catch (error) {
    await event('connection_error', error.message);
  } finally { busy = false; controls(); }
};

element('disconnect').onclick = async () => {
  busy = true;
  controls();
  try {
    await signer.disconnect();
    signer = undefined;
    element('account').textContent = 'Disconnected';
    element('balance').textContent = '';
    await event('disconnected', 'Devnet wallet disconnected.');
  } catch (error) { await event('disconnect_error', error.message); }
  finally { busy = false; controls(); }
};

async function confirmSaved(resuming = false) {
  element('hash').textContent = checkpoint.hash;
  await event(resuming ? 'resuming' : 'submitted', resuming ? 'Checking the saved transaction.' : 'Transaction submitted. Waiting for confirmation.', { hash: checkpoint.hash });
  const committed = await client.waitTransaction(checkpoint.hash, 0, 120000);
  if (committed?.status !== 'committed') throw new Error('Transaction confirmation timed out. Reload to check the saved hash.');
  const live = await client.getCellLive({ txHash: checkpoint.hash, index: 0 }, true);
  if (!live || live.cellOutput.capacity !== checkpoint.amount || !live.cellOutput.lock.eq(ccc.Script.from(config.recipientLock))) {
    throw new Error('Recipient output did not match the transfer');
  }
  await event('committed', `Confirmed ${ccc.fixedPointToString(checkpoint.amount)} CKB to the recipient.`, { hash: checkpoint.hash });
  if (signer) await refreshBalance();
}

element('transfer').onclick = async () => {
  busy = true;
  controls();
  try {
    const text = element('amount').value.trim();
    if (!/^\d+(\.\d{1,8})?$/.test(text)) throw new Error('Enter a CKB amount with up to eight decimal places.');
    const amount = ccc.fixedPointFrom(text);
    if (amount < 61_00000000n) throw new Error('The recipient Cell needs at least 61 CKB.');
    await event('building', `Building a ${text} CKB transfer.`, { amount: String(amount) });
    const tx = ccc.Transaction.from({ outputs: [{ capacity: amount, lock: config.recipientLock }], outputsData: ['0x'] });
    await tx.completeInputsByCapacity(signer);
    await tx.completeFeeBy(signer, 1000);
    await event('awaiting_signature', 'Waiting for the wallet to approve signing.');
    const signed = await signer.signTransaction(tx);
    const payload = { hash: signed.hash(), amount: String(amount), transaction: JsonRpcTransformers.transactionFrom(signed) };
    // Persist the signed bytes before broadcasting so a reload can resume the same hash.
    await api('/api/checkpoint', payload);
    checkpoint = { ...payload, amount };
    await client.sendTransaction(signed);
    await confirmSaved();
  } catch (error) {
    if (error instanceof ccc.JsonRpcError && error.code === ccc.SignerJsonRpcErrorCode.UserRejected) {
      await event('cancelled', 'Signing cancelled. You can review the transfer again.', { code: error.code });
    } else if (error instanceof ccc.ErrorTransactionInsufficientCapacity) {
      await event('insufficient_funds', 'Insufficient CKB for this transfer and its fee.', { error: error.message, missing: String(error.amount) });
    } else { await event('error', error.message); }
  } finally { busy = false; controls(); }
};

async function decide(allow) {
  const id = approvalId;
  element('approval').close();
  await api('/api/decision', { id, allow });
}
element('approve').onclick = () => decide(true);
element('reject').onclick = () => decide(false);
element('approval').oncancel = e => { e.preventDefault(); void decide(false); };
let polling = false;
setInterval(async () => {
  if (polling) return;
  polling = true;
  try {
    const { approval } = await api('/api/approval');
    if (approval && approval.id !== approvalId) {
      approvalId = approval.id;
      element('approval-text').textContent = approval.message;
      element('approval').showModal();
    }
  } finally { polling = false; }
}, 300);

if (checkpoint) {
  checkpoint.amount = BigInt(checkpoint.amount);
  busy = true;
  controls();
  try {
    const signed = JsonRpcTransformers.transactionTo(checkpoint.transaction);
    const record = await client.getTransaction(checkpoint.hash);
    if (!record || record.status === 'unknown') await client.sendTransaction(signed);
    await confirmSaved(true);
  } catch (error) { await event('error', error.message); }
  finally { busy = false; controls(); }
}
