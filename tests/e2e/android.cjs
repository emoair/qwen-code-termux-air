// SPDX-License-Identifier: Apache-2.0
// Loaded only by the smoke-test subprocess. No real device or PTY is emulated.
const net = require('node:net');
const os = require('node:os');
const { syncBuiltinESMExports } = require('node:module');

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const port = first?.port ?? first;
  const host = first?.host ?? (typeof args[1] === 'string' ? args[1] : undefined);
  if (host !== '127.0.0.1' || String(port) !== process.env.MOCK_PORT) {
    process.stderr.write('[blocked connection]\n');
    throw new Error('Only the local mock model is available during this test');
  }
  return connect.apply(this, args);
};

Object.defineProperty(process, 'platform', { value: 'android' });
Object.defineProperty(process, 'arch', { value: 'arm64' });
os.platform = () => 'android';
os.arch = () => 'arm64';
syncBuiltinESMExports();
