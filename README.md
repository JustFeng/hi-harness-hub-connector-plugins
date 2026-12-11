# @justfeng/hh-hub-connector

Standalone **hi harness** Runtime extension that connects your local Runtime Service outbound to a Zero-Knowledge Hub Relay (`@justfeng/hh-hub-relay`) over `@justfeng/hh-secure-transport`.

Designed for NAT / firewall traversal with **zero inbound ports**, **zero local TLS certificates**, and **zero plaintext exposure to the Hub**. Requires **no modifications to hi harness `main`**.

## Dependencies

- **Runtime Dependency**: [`@justfeng/hh-secure-transport`](https://www.npmjs.com/package/@justfeng/hh-secure-transport) (`^0.1.3`) — owns the Host's `Ed25519` identity (`hostId = SHA-256(hostSignPublic)[0..24]`), E2EE handshakes, device registry, and outbound Hub WebSocket agent with 15s `ping/pong` heartbeat and OS sleep/wake fast reconnect.
- **Hub Server**: Works with [`@justfeng/hh-hub-relay`](https://www.npmjs.com/package/@justfeng/hh-hub-relay) (`>=0.1.4`).
- **Client UI**: Works with the standalone Mobile/Web client (`hi-harness-mobile-hub-client-demo`).

## Security & Resilience Model

- **`Host Auth Token` (`--host-token`)**: Issued by your Hub Relay server and entered in this Desktop plugin to prevent unauthorized Hosts from freeloading your private Hub. **Never embedded in pairing QR codes.**
- **Client-Only `Host Display Name`**: Defaults to the machine hostname and can be customized in Settings. Placed **only** inside the QR invite so multi-host clients display each computer's name instead of the Hub hostname; **never sent to or seen by the Hub**.
- **One-Time QR `pairCode`**: Automatically minted by your local Runtime Service when clicking **Show Pairing QR**. Rotating a QR **immediately invalidates** the previous QR code.
- **Automatic Sleep/Wake Recovery**: Maintains a 15-second WebSocket heartbeat and wall-clock jump detector so connections recover automatically within seconds after laptop sleep/wake.
- **Zero-Knowledge Relay**: The Hub only sees `hostId`, `deviceId`, and encrypted bytes; it cannot decrypt messages, pairing codes, or Runtime tokens.

## Installation & Updates (hi harness Desktop App)

1. Open **hi harness Desktop** → **Settings → Plugins → Install** (`设置 → 插件 → 安装`).
2. Enter the npm package name and install:
   ```text
   @justfeng/hh-hub-connector
   ```
3. To update later, open **Settings → Plugins** (`设置 → 插件`), find **Hub Relay Connector** (`公网 Hub 接入`) in the installed plugins list, and click **Update** (`更新`).

## Usage & Startup

1. Start your Hub Relay server (`@justfeng/hh-hub-relay`) and copy the printed **Host Auth Token**.
2. Open **Hub Relay Connector** (`公网 Hub 接入`) in hi harness Desktop Settings.
3. Fill in:
   - **Host Display Name**: e.g. `My MacBook` (defaults to OS hostname; shown only in paired clients, never sent to Hub)
   - **Hub Relay URL**: e.g. `https://hub.example.com:8787`
   - **Host Auth Token**: paste the `--host-token` from your Hub server
   - **Standalone Client Web URL** *(optional)*: e.g. `https://m.example.com:8792` or `https://m.example.com/demo/index.html` (used to generate 1-click `#pair=...` QR links)
4. Click **Connect to Hub** (`连接 Hub`). Connection errors (such as `HTTP 401` or network unreachable) are displayed directly in the UI.
5. Click **Show Pairing QR** (`显示配对二维码`):
   - **Hide (`收起`)** collapses the QR from screen view.
   - **Rotate QR (`更换二维码`)** issues a new QR and immediately invalidates the old one.
   - **Invalidate & Hide (`作废并收起`)** immediately invalidates the active QR and hides it.

## License

Apache-2.0
