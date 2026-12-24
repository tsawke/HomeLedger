[Original guide](README.md)

# HomeLedger

HomeLedger is a WeChat mini program for recording household transactions and managing family access. It uses cloud functions for the server-side operations.

## Getting started

Open the project in WeChat Developer Tools with a test application and cloud environment. Start with the [record entry page](miniprogram/pages/addRecord/) and [family settings](miniprogram/pages/family/). Match the client calls to [cloudfunctions](cloudfunctions/) using fictional transactions.

## Local configuration

Copy `project.config.example.json` to `project.config.json` and set your test application ID. Copy `miniprogram/envList.example.js` to `miniprogram/envList.js` and set your test environment ID. Set `HOMELEDGER_ADMIN_OPENIDS` in the `adminOps` cloud function to a comma-separated list of administrator OpenIDs. An empty list denies all administrator requests.
