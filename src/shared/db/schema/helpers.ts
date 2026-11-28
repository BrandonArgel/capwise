import { char, timestamp, uuid } from "drizzle-orm/pg-core";

export function uuidId() {
  return {
    id: uuid("id").defaultRandom().primaryKey(),
  };
}

export function currencyCodeColumn(columnName = "currency_code") {
  return char(columnName, { length: 3 }).notNull();
}

export function createdAtColumn() {
  return {
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  };
}

export function timestamps() {
  return {
    ...createdAtColumn(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  };
}
