import { z } from "zod";
import { type OcppCall, OcppIncoming } from "../../ocppMessage";
import type { VCP } from "../../vcp";
import { StatusInfoTypeSchema } from "./_common";
import { notifyEventOcppOutgoing } from "./notifyEvent";

const CancelReservationReqSchema = z.object({
  reservationId: z.number().int(),
});
type CancelReservationReqType = typeof CancelReservationReqSchema;

const CancelReservationResSchema = z.object({
  status: z.enum(["Accepted", "Rejected"]),
  statusInfo: StatusInfoTypeSchema.nullish(),
});
type CancelReservationResType = typeof CancelReservationResSchema;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class CancelReservationOcppIncoming extends OcppIncoming<
  CancelReservationReqType,
  CancelReservationResType
> {
  reqHandler = async (
    vcp: VCP,
    call: OcppCall<z.infer<CancelReservationReqType>>
  ): Promise<void> => {
    vcp.respond(this.response(call, { status: "Accepted" }));

    await sleep(5001);

    // If a specific EVSE was reserved for this reservation, the Charging Station sends a
    // NotifyEventRequest with variable "AvailabilityState" set to "Available" for all the Connectors of that EVSE.
    vcp.send(
      notifyEventOcppOutgoing.request({
        generatedAt: new Date().toISOString(),
        tbc: false,
        seqNo: 0,
        eventData: [
          {
            eventId: Math.floor(Math.random() * 1000000),
            timestamp: new Date().toISOString(),
            trigger: "Delta",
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
            trigger: "Delta",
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
  };
}

export const cancelReservationOcppIncoming = new CancelReservationOcppIncoming(
  "CancelReservation",
  CancelReservationReqSchema,
  CancelReservationResSchema
);
