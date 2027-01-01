import type { TableConnection, Coordinate } from "./types";
const X_OFFSET = 600;
const Y_OFFSET = 600;

export function calculateCordinateForTables(refs: TableConnection[]): Map<string, Coordinate> {

    const graph = new Map<string, string[]>(); // table_name: [tables]
    const not_primary_table = new Set<string>();
    const primary_tables = new Set<string>();

    // construct graph data structure to sort table relation
    // collect primary tables
    for (const r of refs) {
        if (!not_primary_table.has(r.parent_table)) {
            primary_tables.add(r.parent_table);
        }
        primary_tables.delete(r.child_table);
        not_primary_table.add(r.child_table);
        if (graph.has(r.parent_table)) {
            if (graph.get(r.parent_table).includes(r.child_table)) continue;
            if (r.parent_table == r.child_table) continue;
            graph.set(r.parent_table, [...graph.get(r.parent_table), r.child_table]);
        } else {
            if (r.parent_table == r.child_table) {
                graph.set(r.parent_table, []);
            } else {
                graph.set(r.parent_table, [r.child_table]);
            }
        }
    }

    let index = 0;
    const table_coordinates = new Map<string, Coordinate>();
    for (const starting_table_name of Array.from(primary_tables.values())) {

        // Define queue item
        type QueueItem = { name: string, level: number, sibling_number: number, parent_y: number };
        const queue_tables: QueueItem[] = [{
            name: starting_table_name,
            level: 0,
            parent_y: 0,
            sibling_number: index++
        }];

        while (queue_tables.length) {

            // Get current table
            const current_table = queue_tables.shift();


            // calculate coordinates of the table
            const x = current_table.level * X_OFFSET;
            const y = current_table.parent_y + (current_table.sibling_number * Y_OFFSET);
            if (!table_coordinates.has(current_table.name)) {
                table_coordinates.set(current_table.name, { x, y })
            }

            // add children for processing
            if (graph.has(current_table.name)) {
                queue_tables.push(...graph.get(current_table.name).map((name: string, sibling_number: number) => ({
                    name: name,
                    level: current_table.level + 1,
                    sibling_number: sibling_number,
                    parent_y: y
                })))
            }
        }
    }

    return table_coordinates;

}