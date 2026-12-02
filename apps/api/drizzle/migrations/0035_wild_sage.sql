CREATE TABLE "prediction_accuracy" (
	"id" serial PRIMARY KEY NOT NULL,
	"season_id" integer NOT NULL,
	"year" integer NOT NULL,
	"payload" jsonb NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "prediction_accuracy_season_id_unique" UNIQUE("season_id")
);
--> statement-breakpoint
ALTER TABLE "prediction_accuracy" ADD CONSTRAINT "prediction_accuracy_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;