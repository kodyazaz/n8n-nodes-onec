# n8n-nodes-onec

[![npm](https://img.shields.io/npm/v/n8n-nodes-onec)](https://www.npmjs.com/package/n8n-nodes-onec)
[![CI](https://github.com/kodyazaz/n8n-nodes-onec/actions/workflows/ci.yml/badge.svg)](https://github.com/kodyazaz/n8n-nodes-onec/actions/workflows/ci.yml)

An [n8n](https://n8n.io) community node for **1C:Enterprise**: read, write and watch your 1C data from n8n workflows. Built by [KodYaz](https://kodyaz.az).

[Azərbaycanca](README.az.md)

## Requirements

- A 1C infobase that publishes the HTTP service described in the [1C setup guide](docs/1c-setup.az.md) (in Azerbaijani, with full BSL code)
- Or install the ready-made [1C Universal API](https://github.com/kodyazaz/1c-universal-api) extension, without changing your configuration
- A self-hosted n8n instance

## Install

In n8n open **Settings → Community Nodes → Install** and enter `n8n-nodes-onec`.

## Credentials

Create a **1C API** credential:

| Field | Value |
|---|---|
| Base URL | `http://server/base/hs/api` |
| User | A 1C infobase user |
| Password | Its password |

The node can do whatever this 1C user can do. Create a dedicated user with read access only to the objects your workflows need, add write access only where you use **Create or Update**, never use an administrator account, and publish the service over HTTPS.

## Operations

| Operation | What it does |
|---|---|
| Get Metadata | Lists catalogs, documents and registers |
| Get Records | Reads records with paging and a date filter |
| Count Records | Returns the number of records |
| Get Structure | Returns field names, types and example values |
| Create or Update | Writes a catalog item or creates a document |
| Batch Read | Reads several objects into one result |
| Raw Request | Sends a GET request to any path of the service |
| Watch New Documents | Returns documents dated after the previous check |
| Watch Metadata Changes | Reports objects added to or removed from the configuration |

Operations run once for every input item. The two watch operations run once and are meant to follow a **Schedule Trigger**.

## Behaviour worth knowing

- **Retries:** GET requests are retried on 429, 503 and network errors. POST requests are never retried, so a lost connection cannot create a second document by itself. Check 1C before running a failed write again.
- **Dates:** values with a time zone are converted to the workflow time zone before they are sent. Set the workflow time zone to the one your 1C server uses.
- **Watch New Documents** filters by document date, so a document entered later with an earlier date is not reported.

## Development

```bash
npm ci
npm test
npm run build
npm run dev
```

Node.js 22 or later is required.

## Support

[info@kodyaz.az](mailto:info@kodyaz.az) · [kodyaz.az](https://kodyaz.az) · [Issues](https://github.com/kodyazaz/n8n-nodes-onec/issues)

## License

[MIT](LICENSE.md) © 2026 KodYaz
