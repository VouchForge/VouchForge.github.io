import {integer,sqliteTable,text} from 'drizzle-orm/sqlite-core'
export const workspaces=sqliteTable('workspaces',{
 owner:text('owner').primaryKey(),version:integer('version').notNull(),updated:integer('updated').notNull(),payload:text('payload').notNull()
})
