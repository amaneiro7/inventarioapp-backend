#!/bin/sh
set -eu

# Apply Daily / Weekly (Sunday) / Monthly (1st day) retention without external tools.
# Usage: apply_gfs_retention <backup_file_path> <category_dir> <daily_days> <weekly_days> <monthly_days>
apply_gfs_retention() {
	src_file="$1"
	category_dir="$2"
	daily_days="${3:-14}"
	weekly_days="${4:-35}"
	monthly_days="${5:-180}"

	daily_dir="${category_dir}/daily"
	weekly_dir="${category_dir}/weekly"
	monthly_dir="${category_dir}/monthly"

	mkdir -p "$daily_dir" "$weekly_dir" "$monthly_dir"

	day_of_week="$(date +%u)"
	day_of_month="$(date +%d)"
	base_name="$(basename "$src_file")"

	if [ "$day_of_week" = "7" ]; then
		cp -f "$src_file" "${weekly_dir}/${base_name}"
	fi

	if [ "$day_of_month" = "01" ]; then
		cp -f "$src_file" "${monthly_dir}/${base_name}"
	fi

	find "$daily_dir" -type f -mtime +"$daily_days" -delete
	find "$weekly_dir" -type f -mtime +"$weekly_days" -delete
	find "$monthly_dir" -type f -mtime +"$monthly_days" -delete
}
