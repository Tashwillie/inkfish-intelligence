// T-021. FR-REC-3. DECISION-10. Validate a record body against its draft schema.

import { schemaFor, type JsonSchemaProperty } from "./record-schemas";
import { isRecordType, type RecordType } from "./record-types";

export class RecordBodyValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecordBodyValidationError";
  }
}

export function assertRecordBody(type: string, body: unknown): asserts body is Record<string, unknown> {
  if (!isRecordType(type)) {
    throw new RecordBodyValidationError("That record type is not supported.");
  }
  validateBody(type, body);
}

export function validateBody(type: RecordType, body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new RecordBodyValidationError("The record body must be an object.");
  }
  const schema = schemaFor(type);
  const input = body as Record<string, unknown>;
  const keys = Object.keys(input);

  for (const key of keys) {
    if (!(key in schema.properties)) {
      throw new RecordBodyValidationError(`Unexpected field: ${key}.`);
    }
  }
  for (const key of schema.required) {
    if (!(key in input) || input[key] === undefined || input[key] === null) {
      throw new RecordBodyValidationError(`Missing field: ${key}.`);
    }
  }
  for (const [key, value] of Object.entries(input)) {
    checkProperty(key, value, schema.properties[key]!);
  }
  return input;
}

function checkProperty(key: string, value: unknown, property: JsonSchemaProperty) {
  if (property.type === "string") {
    if (typeof value !== "string") {
      throw new RecordBodyValidationError(`${key} must be text.`);
    }
    if (property.enum && !(property.enum as readonly string[]).includes(value)) {
      throw new RecordBodyValidationError(`${key} is not an allowed value.`);
    }
    if (property.minLength !== undefined && value.length < property.minLength) {
      throw new RecordBodyValidationError(`${key} is too short.`);
    }
    if (property.maxLength !== undefined && value.length > property.maxLength) {
      throw new RecordBodyValidationError(`${key} is too long.`);
    }
    return;
  }
  if (property.type === "number") {
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new RecordBodyValidationError(`${key} must be a number.`);
    }
    if (property.minimum !== undefined && value < property.minimum) {
      throw new RecordBodyValidationError(`${key} is too small.`);
    }
    if (property.maximum !== undefined && value > property.maximum) {
      throw new RecordBodyValidationError(`${key} is too large.`);
    }
    return;
  }
  if (property.type === "boolean") {
    if (typeof value !== "boolean") {
      throw new RecordBodyValidationError(`${key} must be true or false.`);
    }
    return;
  }
  if (!Array.isArray(value)) {
    throw new RecordBodyValidationError(`${key} must be a list.`);
  }
  if (property.maxItems !== undefined && value.length > property.maxItems) {
    throw new RecordBodyValidationError(`${key} has too many items.`);
  }
  for (const item of value) {
    if (typeof item !== "string") {
      throw new RecordBodyValidationError(`${key} items must be text.`);
    }
    if (property.items.maxLength !== undefined && item.length > property.items.maxLength) {
      throw new RecordBodyValidationError(`${key} has an item that is too long.`);
    }
  }
}
