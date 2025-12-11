require("dotenv").config();

import path from "path";
import * as uuid from "uuid";
import { OcppVersion } from "./src/ocppVersion";
import { authorizeOcppOutgoing } from "./src/v21/messages/authorize";
import { bootNotificationOcppOutgoing } from "./src/v21/messages/bootNotification";
import { notifyEventOcppOutgoing } from "./src/v21/messages/notifyEvent";
import { securityEventNotificationOcppOutgoing } from "./src/v21/messages/securityEventNotification";
import { statusNotificationOcppOutgoing } from "./src/v21/messages/statusNotification";
import { transactionEventOcppOutgoing } from "./src/v21/messages/transactionEvent";
import { VCP } from "./src/vcp";
import { generateOCSPRequestDataWithOpenSSL } from "./src/utils/certUtils";
import { reservationStatusUpdateOcppOutgoing } from "./src/v21/messages/reservationStatusUpdate";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const vcp = new VCP({
  endpoint: process.env.WS_URL ?? "ws://localhost:3000",
  chargePointId: process.env.CP_ID ?? "123456",
  ocppVersion: OcppVersion.OCPP_2_1,
  basicAuthPassword: process.env.PASSWORD ?? undefined,
  adminPort: Number.parseInt(process.env.ADMIN_WS_PORT ?? "9999"),
});

(async () => {
  await vcp.connect();

  // Boot message
  await sleep(3000);
  vcp.send(
    bootNotificationOcppOutgoing.request({
      reason: "PowerUp",
      chargingStation: {
        model: "VirtualChargePoint",
        vendorName: "Solidstudio",
      },
    })
  );

  // Set available connectors
  await sleep(3000);
  vcp.send(
    notifyEventOcppOutgoing.request({
      generatedAt: new Date().toISOString(),
      tbc: false,
      seqNo: 0,
      eventData: [
        {
          eventId: Math.floor(Math.random() * 1000000),
          timestamp: new Date().toISOString(),
          trigger: "Alerting",
          actualValue: "Available",
          eventNotificationType: "PreconfiguredMonitor",
          component: {
            name: "Connector",
            evse: {
              id: 1,
              connectorId: 1,
            },
          },
          variable: {
            name: "AvailabilityState",
          },
        },
        {
          eventId: Math.floor(Math.random() * 1000001),
          timestamp: new Date().toISOString(),
          trigger: "Alerting",
          actualValue: "Available",
          eventNotificationType: "PreconfiguredMonitor",
          component: {
            name: "Connector",
            evse: {
              id: 1,
              connectorId: 2,
            },
          },
          variable: {
            name: "AvailabilityState",
          },
        },
        {
          eventId: Math.floor(Math.random() * 1000002),
          timestamp: new Date().toISOString(),
          trigger: "Alerting",
          actualValue: "Available",
          eventNotificationType: "PreconfiguredMonitor",
          component: {
            name: "Connector",
            evse: {
              id: 2,
              connectorId: 1,
            },
          },
          variable: {
            name: "AvailabilityState",
          },
        },
      ],
    })
  );

  // Sleep 30 seconds to let csms to send reserveNow request
  await sleep(30 * 1000);

  // Using E02 - Start Transaction - Cable Plugin First
  // EV plugs in
  vcp.send(
    notifyEventOcppOutgoing.request({
      generatedAt: new Date().toISOString(),
      tbc: false,
      seqNo: 0,
      eventData: [
        {
          eventId: Math.floor(Math.random() * 1000003),
          timestamp: new Date().toISOString(),
          trigger: "Alerting",
          actualValue: "Occupied",
          eventNotificationType: "PreconfiguredMonitor",
          component: {
            name: "Connector",
            evse: {
              id: 1,
              connectorId: 1,
            },
          },
          variable: {
            name: "AvailabilityState",
          },
        },
        {
          eventId: Math.floor(Math.random() * 1000004),
          timestamp: new Date().toISOString(),
          trigger: "Alerting",
          actualValue: "Available",
          eventNotificationType: "PreconfiguredMonitor",
          component: {
            name: "Connector",
            evse: {
              id: 1,
              connectorId: 2,
            },
          },
          variable: {
            name: "AvailabilityState",
          },
        },
      ],
    })
  );

  // data preparation
  const transactionId = uuid.v4();
  let transactionSeqNo = 0;
  const evseDetails = { id: 1, connectorId: 1 };

  // TransactionEventRequest
  await sleep(5001);
  vcp.send(
    transactionEventOcppOutgoing.request({
      timestamp: new Date().toISOString(),
      seqNo: transactionSeqNo++,
      eventType: "Started",
      triggerReason: "CablePluggedIn",
      transactionInfo: {
        transactionId: transactionId,
        chargingState: "EVConnected",
      },
      reservationId: 0, // E01.FR.13 This transaction ends a reservation
      evse: evseDetails,
    })
  );

  // Authorize user
  await sleep(5001);
  vcp.send(
    authorizeOcppOutgoing.request({
      idToken: {
        idToken: "FF88888801",
        type: "ISO14443",
      },
    })
  );

  // TransactionEventRequest
  await sleep(5001);
  vcp.send(
    transactionEventOcppOutgoing.request({
      timestamp: new Date().toISOString(),
      seqNo: transactionSeqNo++,
      eventType: "Updated",
      triggerReason: "Authorized",
      transactionInfo: {
        transactionId: transactionId,
        chargingState: "Charging",
      },
      idToken: {
        idToken: "FF88888801",
        type: "ISO14443",
      },
      evse: evseDetails,
      meterValue: [
        {
          timestamp: new Date().toISOString(),
          sampledValue: [
            {
              value: 0,
              measurand: "Energy.Active.Import.Register",
              unitOfMeasure: {
                unit: "kWh",
              },
            },
          ],
        },
      ],
    })
  );

  // TransactionEventRequest ended
  await sleep(5001);
  vcp.send(
    transactionEventOcppOutgoing.request({
      timestamp: new Date().toISOString(),
      seqNo: transactionSeqNo++,
      eventType: "Ended",
      triggerReason: "RemoteStop",
      transactionInfo: {
        transactionId: transactionId,
        chargingState: "Idle",
        stoppedReason: "Remote",
      },
      evse: evseDetails,
      meterValue: [
        {
          timestamp: new Date().toISOString(),
          sampledValue: [
            {
              value: 0,
              measurand: "Energy.Active.Import.Register",
              unitOfMeasure: {
                unit: "kWh",
              },
            },
          ],
        },
      ],
    })
  );

  // Ev disconnects
  await sleep(5001);
  vcp.send(
    notifyEventOcppOutgoing.request({
      generatedAt: new Date().toISOString(),
      tbc: false,
      seqNo: 0,
      eventData: [
        {
          eventId: Math.floor(Math.random() * 1000005),
          timestamp: new Date().toISOString(),
          trigger: "Alerting",
          actualValue: "Available",
          eventNotificationType: "PreconfiguredMonitor",
          component: {
            name: "Connector",
            evse: {
              id: 1,
              connectorId: 1,
            },
          },
          variable: {
            name: "AvailabilityState",
          },
        },
      ],
    })
  );
})();
