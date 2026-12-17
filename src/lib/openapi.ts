import { STATUSES } from "./types";
import { USERS } from "./users";

/**
 * Hand-written OpenAPI 3.1 description of the API. Served at
 * /api/openapi.json and rendered at /docs.
 */
const errorRef = (description: string) => ({
  description,
  content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
});

const dataOf = (ref: string, array = false) => ({
  "application/json": {
    schema: {
      type: "object",
      required: ["data"],
      properties: {
        data: array ? { type: "array", items: { $ref: ref } } : { $ref: ref },
      },
    },
  },
});

const userHeader = { $ref: "#/components/parameters/UserId" };
const idParam = { name: "id", in: "path", required: true, schema: { type: "string" } };

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Request Workflow API",
    version: "1.0.0",
    description:
      "Creators draft and submit requests; Reviewers approve or reject them. Every rule is enforced on the server. The acting user is identified by the x-user-id header (simulated auth).",
  },
  paths: {
    "/api/users": {
      get: {
        summary: "List seeded users",
        description: "No auth needed. Use one of these ids as x-user-id.",
        responses: { "200": { description: "The seeded users", content: dataOf("#/components/schemas/User", true) } },
      },
    },
    "/api/requests": {
      get: {
        summary: "List requests you can see",
        description: "Creators see their own requests. Reviewers see everything except drafts. Newest first.",
        parameters: [
          userHeader,
          { name: "status", in: "query", required: false, schema: { $ref: "#/components/schemas/Status" } },
        ],
        responses: {
          "200": { description: "Visible requests", content: dataOf("#/components/schemas/Request", true) },
          "400": errorRef("Unknown status filter (VALIDATION_ERROR)"),
          "401": errorRef("Missing or unknown x-user-id (UNAUTHENTICATED)"),
        },
      },
      post: {
        summary: "Create a draft",
        description: "Creators only. The new request starts in Draft.",
        parameters: [userHeader],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/CreateRequest" } } },
        },
        responses: {
          "201": { description: "Draft created", content: dataOf("#/components/schemas/Request") },
          "400": errorRef("Invalid body (VALIDATION_ERROR) or malformed JSON (INVALID_JSON)"),
          "401": errorRef("Missing or unknown x-user-id (UNAUTHENTICATED)"),
          "403": errorRef("Caller is not a Creator (FORBIDDEN_ROLE)"),
        },
      },
    },
    "/api/requests/{id}": {
      get: {
        summary: "Get one request",
        parameters: [userHeader, idParam],
        responses: {
          "200": { description: "The request, including its history", content: dataOf("#/components/schemas/Request") },
          "401": errorRef("Missing or unknown x-user-id (UNAUTHENTICATED)"),
          "404": errorRef("Doesn't exist, or isn't visible to you (NOT_FOUND)"),
        },
      },
    },
    "/api/requests/{id}/status": {
      patch: {
        summary: "Change a request's status",
        description:
          "Checks run in this order: auth (401), visibility (404), transition (409), role (403), ownership (403). A successful change appends a history entry.",
        parameters: [userHeader, idParam],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/ChangeStatus" } } },
        },
        responses: {
          "200": { description: "Updated request", content: dataOf("#/components/schemas/Request") },
          "400": errorRef("Invalid body (VALIDATION_ERROR) or malformed JSON (INVALID_JSON)"),
          "401": errorRef("Missing or unknown x-user-id (UNAUTHENTICATED)"),
          "403": errorRef("Role may not make this move (FORBIDDEN_ROLE) or not the owner (FORBIDDEN_OWNER)"),
          "404": errorRef("Doesn't exist, or isn't visible to you (NOT_FOUND)"),
          "409": errorRef("Move not allowed from the current status (INVALID_TRANSITION)"),
        },
      },
    },
  },
  components: {
    parameters: {
      UserId: {
        name: "x-user-id",
        in: "header",
        required: true,
        description: "Acting user (simulated auth).",
        schema: { type: "string", enum: USERS.map((u) => u.id) },
      },
    },
    schemas: {
      Status: { type: "string", enum: [...STATUSES] },
      Role: { type: "string", enum: ["Creator", "Reviewer"] },
      User: {
        type: "object",
        required: ["id", "name", "role"],
        properties: { id: { type: "string" }, name: { type: "string" }, role: { $ref: "#/components/schemas/Role" } },
      },
      HistoryEntry: {
        type: "object",
        required: ["from", "to", "by", "role", "at"],
        properties: {
          from: { oneOf: [{ $ref: "#/components/schemas/Status" }, { type: "null" }] },
          to: { $ref: "#/components/schemas/Status" },
          by: { type: "string", description: "User id" },
          role: { $ref: "#/components/schemas/Role" },
          at: { type: "string", format: "date-time" },
          reason: { type: "string", description: "Only on moves to Rejected" },
        },
      },
      Request: {
        type: "object",
        required: ["id", "title", "description", "status", "createdBy", "createdAt", "updatedAt", "history"],
        properties: {
          id: { type: "string", format: "uuid" },
          title: { type: "string" },
          description: { type: "string" },
          status: { $ref: "#/components/schemas/Status" },
          createdBy: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          history: { type: "array", items: { $ref: "#/components/schemas/HistoryEntry" } },
        },
      },
      CreateRequest: {
        type: "object",
        additionalProperties: false,
        required: ["title", "description"],
        properties: {
          title: { type: "string", minLength: 3, maxLength: 100 },
          description: { type: "string", minLength: 1, maxLength: 2000 },
        },
      },
      ChangeStatus: {
        type: "object",
        additionalProperties: false,
        required: ["status"],
        properties: {
          status: { $ref: "#/components/schemas/Status" },
          reason: { type: "string", minLength: 1, maxLength: 500, description: "Only allowed with Rejected" },
        },
      },
      ErrorResponse: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: {
                type: "string",
                enum: [
                  "VALIDATION_ERROR",
                  "INVALID_JSON",
                  "UNAUTHENTICATED",
                  "FORBIDDEN_ROLE",
                  "FORBIDDEN_OWNER",
                  "NOT_FOUND",
                  "INVALID_TRANSITION",
                  "INTERNAL_ERROR",
                ],
              },
              message: { type: "string" },
              details: {},
            },
          },
        },
      },
    },
  },
} as const;
