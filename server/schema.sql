CREATE TABLE IF NOT EXISTS `wishes` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`rev` integer NOT NULL
);
CREATE TABLE IF NOT EXISTS `agent_activity` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` integer NOT NULL,
	`action` text NOT NULL,
	`target` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `shelf` (
	`id` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`data` text NOT NULL,
	`archived` integer NOT NULL
);
CREATE TABLE IF NOT EXISTS `preferences` (
	`id` integer PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`rev` integer NOT NULL
);
