require("dotenv").config();

import { OcppVersion } from "./src/ocppVersion";
import { bootNotificationOcppOutgoing } from "./src/v21/messages/bootNotification";
import { notifyDERAlarmOcppOutgoing } from "./src/v21/messages/notifyDERAlarm";
import { notifyDERStartStopOcppOutgoing } from "./src/v21/messages/notifyDERStartStop";
import { reportDERControlOcppOutgoing } from "./src/v21/messages/reportDERControl";
import { securityEventNotificationOcppOutgoing } from "./src/v21/messages/securityEventNotification";
import { statusNotificationOcppOutgoing } from "./src/v21/messages/statusNotification";
import { VCP } from "./src/vcp";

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
  vcp.send(
    bootNotificationOcppOutgoing.request({
      reason: "PowerUp",
      chargingStation: {
        model: "VirtualChargePoint",
        vendorName: "Solidstudio",
      },
    })
  );
  await sleep(5001);
  vcp.send(
    statusNotificationOcppOutgoing.request({
      evseId: 1,
      connectorId: 1,
      connectorStatus: "Available",
      timestamp: new Date().toISOString(),
    })
  );

  await sleep(5001);

  vcp.send(
    securityEventNotificationOcppOutgoing.request({
      type: "SecurityEvent",
      timestamp: new Date().toISOString(),
    })
  );

  await sleep(3000);
  vcp.send(
    notifyDERAlarmOcppOutgoing.request({
      controlType: "EnterService",
      timestamp: new Date().toISOString(),
      gridEventFault: "CurrentImbalance",
      alarmEnded: false,
      extraInfo: "Test DER Alarm",
    })
  );

  await sleep(4000);

  vcp.send(
    notifyDERStartStopOcppOutgoing.request({
      controlId: "1234567890",
      started: true,
      timestamp: new Date().toISOString(),
      supersededIds: ["1234567890"],
    })
  );

  await sleep(3000);
  vcp.send(
    notifyDERStartStopOcppOutgoing.request({
      controlId: "1234567890",
      started: false,
      timestamp: new Date().toISOString(),
      supersededIds: ["1234567890"],
    })
  );

  await sleep(4000);
  vcp.send(
    reportDERControlOcppOutgoing.request({
      requestId: 1,
      tbc: false,
      curve: [
        {
          id: "1234567890",
          isDefault: false,
          isSuperseded: false,
          curveType: "EnterService",
          curve: {
            priority: 1,
            yUnit: "PctMaxW",
            responseTime: 1,
            startTime: new Date().toISOString(),
            duration: 1,
            hysteresis: {
              hysteresisHigh: 1,
              hysteresisLow: 1,
            },
            voltageParams: {
              hv10MinMeanValue: 1,
              hv10MinMeanTripDelay: 1,
              powerDuringCessation: "Active",
            },
            reactivePowerParams: {
              vRef: 1,
            },
            curveData: [
              {
                x: 1,
                y: 1,
              },
            ],
          }
        },
      ],
    })
  )
})();
