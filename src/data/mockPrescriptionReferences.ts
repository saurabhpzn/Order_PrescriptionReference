/**
 * Mock prescription reference rows for embedded C4C v2 Sales Order Item UI.
 * TODO: Replace with API response mapping when backend integration is added
 * (e.g. fetch by sales order item UUID from C4C / custom service).
 */
export type PrescriptionReferenceRow = {
  prescriptionId: string;
  matchedQuantity: number;
  createdOn: string;
  userName: string;
  /** Technical key for matching to Sales Order Item — never shown in UI */
  itemUUID: string;
  /** Set when PRESCRIPTION_DEEP_LINK_TEMPLATE is configured (server builds href). */
  prescriptionHref?: string;
};

export const MOCK_PRESCRIPTION_REFERENCES: PrescriptionReferenceRow[] = [
  {
    prescriptionId: "RX-2001",
    matchedQuantity: 5,
    createdOn: "2026-04-12T17:19:46.785Z",
    userName: "Divye Aggarwal",
    itemUUID: "5b2a1c3d-8e9f-4a2b-9d3c-123456789002",
  },
  {
    prescriptionId: "F433-A132-K343-G629",
    matchedQuantity: 1,
    createdOn: "2025-11-20T13:38:00.000Z",
    userName: "Prezien Admin User",
    itemUUID: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  },
  {
    prescriptionId: "RX-2024-00142",
    matchedQuantity: 2,
    createdOn: "2024-11-18T09:15:00.000Z",
    userName: "M. Schmidt",
    itemUUID: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  },
  {
    prescriptionId: "RX-2024-00158",
    matchedQuantity: 1,
    createdOn: "2024-11-19T14:22:00.000Z",
    userName: "J. Weber",
    itemUUID: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  },
  {
    prescriptionId: "RX-2024-00201",
    matchedQuantity: 4,
    createdOn: "2024-11-20T08:45:00.000Z",
    userName: "A. Müller",
    itemUUID: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
  },
  {
    prescriptionId: "RX-2024-00233",
    matchedQuantity: 1,
    createdOn: "2024-11-21T11:03:00.000Z",
    userName: "S. Fischer",
    itemUUID: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
  },
  {
    prescriptionId: "RX-2024-00290",
    matchedQuantity: 3,
    createdOn: "2024-11-22T16:40:00.000Z",
    userName: "L. Hoffmann",
    itemUUID: "c3d4e5f6-a7b8-9012-cdef-123456789012",
  },
];
