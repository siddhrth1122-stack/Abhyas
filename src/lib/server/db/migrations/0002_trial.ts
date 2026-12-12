// Spec OQ-56: trial businesses. Adds one column; existing rows get false.

export const version = "0002_trial";

export const sql = `
alter table businesses add column is_trial boolean not null default false;
`;
