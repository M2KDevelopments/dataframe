import type { EntityData, Field, IEnum, Table, TableConnection, TableDrawflow, TableGroup } from "./types";

const numbers_set = new Set<string>(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
const alphanumeric_set = new Set<string>(["_", "'", '"', "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z"]);
const keywords = [
	'tablegroup',
	'table',
	'enum'
] as const;




function isKeywordDetected(props: { index: number, text: string, keyword: string }) {
	const { index, text, keyword } = props;
	for (let i = 0; i < keyword.length; i++) {
		if (text[index + i].toLowerCase() != keyword[i].toLowerCase()) {
			return false;
		}
	}
	return true;
}

function isNameValid(name: string) {
	// Entity has no name
	if (name.length == 0) {
		return false;
	}

	// Alphanumeric names for table/models
	if (numbers_set.has(name[0]) || !alphanumeric_set.has(name[0])) {
		return false;
	}

	for (let i in name.split("")) {
		if (!(alphanumeric_set.has(name[i]) || numbers_set.has(name[i]))) {
			return false;
		}
	}

	return true;
}

function removeComments(dbml: string) {
	let code = "";
	let is_code_in_block_comment = false
	let is_code_in_singleline_comment = false

	// bool flag to check if code is in comments
	let is_code_in_comments = is_code_in_block_comment || is_code_in_singleline_comment

	for (let i = 0; i < dbml.length; i++) {

		if (is_code_in_comments == false && i < dbml.length - 1) {

			// current and next char == "//" or "/*"
			if (dbml[i] == '/' && dbml[i + 1] == '/') {
				is_code_in_singleline_comment = true;
			} else if (dbml[i] == '/' && dbml[i + 1] == '*') {
				is_code_in_block_comment = true;
			}
		} else if (is_code_in_block_comment == true && i < dbml.length - 1) {

			if (dbml[i] == '*' && dbml[i + 1] == '/') {
				is_code_in_block_comment = false;
				i += 2;
			}
		} else if (is_code_in_singleline_comment == true && i < dbml.length) {
			if (dbml[i] == '\n') {
				is_code_in_singleline_comment = false;
			}
		}

		//flag to check if code is in comments
		is_code_in_comments = is_code_in_block_comment || is_code_in_singleline_comment

		// if code is not commented
		if (is_code_in_comments == false) {
			code += dbml[i]
		}
	}

	return code;
}

function parseEntities(dbml: string) {

	let active_keyword = "";
	let name_of_entity = "";
	let field_text = "";

	const entities: { [key: string]: EntityData[] } = {};
	for (const key of keywords) entities[key] = [] as EntityData[];

	for (let i = 0; i < dbml.length; i++) {

		// already inside scope of entity
		if (!active_keyword) {
			for (const keyword of keywords) {
				const is_keyword_detected = isKeywordDetected({
					index: i,
					keyword: keyword,
					text: dbml
				});

				if (is_keyword_detected) {

					// skip to non-space character next
					i += keyword.length;

					// Get name
					const index_of_open_brace = dbml.indexOf("{", i);

					// Entity has no name
					if (index_of_open_brace == -1) {
						throw new Error("DBML parsing error: No opening brace found for keyword " + keyword);
					}

					name_of_entity = dbml.substring(i, index_of_open_brace).trim();

					// Entity has no name
					if (name_of_entity.length == 0) {
						throw new Error(`${keyword} has no name`);
					}

					// Alphanumeric names for table/models
					if (numbers_set.has(name_of_entity[0]) || !alphanumeric_set.has(name_of_entity[0])) {
						throw new Error(`${keyword} need to start with an alphabet or underscores to: ${name_of_entity}`);
					}

					// Valid entity name
					if (!isNameValid(name_of_entity)) {
						if (name_of_entity.includes("color") && name_of_entity.includes("[")) {
							// enitity has color e.g "Core Entity" [color: #8e44ad]
						} else {
							throw new Error(`${keyword} needs to be a valid name: ${name_of_entity}`);
						}
					}

					// start at the position after open brace
					i = index_of_open_brace + 1;
					active_keyword = keyword;
					break;
				}
			}

			if (name_of_entity) continue;
		}

		// next character 
		if (!active_keyword) continue;

		if (dbml[i] == "}") { // when scope closes
			entities[active_keyword].push({
				name: name_of_entity,
				fields: field_text
			});
			field_text = "";
			name_of_entity = "";
			active_keyword = "";
		} else {
			field_text += dbml[i];
		}

	}

	return entities;
}

function parseReferences(dbml: string) {

	// e.g - Ref: syncs.assigned_user_id > users.id
	// e.g - Ref: syncs . "assigned_user_id" > "users"  .  "id"

	let is_within_quotation_marks = false;

	let is_ref_keyword_found = false;
	let is_ref_collon_found = false;
	const KEYWORD = "ref";

	let is_marker_first_dot_found = false;
	let is_marker_connection_symbol_found = false;
	let is_market_second_dot_found = false;

	let table1_name = "";
	let table2_name = "";
	let field1_name = "";
	let field2_name = "";
	type ConnectionSymbol = ">" | "<" | "-" | undefined;
	let connection_symbol: ConnectionSymbol = undefined;

	// references
	const references: TableConnection[] = [];


	for (let i = 0; i < dbml.length; i++) {

		// check if  we are within quotation marks
		if (!is_within_quotation_marks) {
			if (dbml[i] == '"' || dbml[i] == "'" || dbml[i] == '`') {
				is_within_quotation_marks = true;
			}
		} else {
			if (dbml[i] == '"' || dbml[i] == "'" || dbml[i] == '`') {
				is_within_quotation_marks = false;
			}
		}


		if (is_ref_keyword_found == false) {

			// within quoatations
			if (is_within_quotation_marks) {
				continue;
			}

			const is_keyword_detected = isKeywordDetected({
				index: i,
				keyword: KEYWORD,
				text: dbml
			});

			if (is_keyword_detected) {
				is_ref_keyword_found = true;
				i += KEYWORD.length - 1;
				continue;
			} else continue;
		} else {
			if (is_ref_collon_found == false) {
				// if whitespace skip to next charaters
				if (dbml[i] == " " || dbml[i] == "\n") {
					continue;
				} else if (dbml[i] != ":") {
					throw new Error("DBML parsing error: Legal character after 'Ref'");
				} else {
					is_ref_collon_found = true;
					continue;
				}
			} else {

				// Get the first table name
				if (is_marker_first_dot_found == false) {
					if (dbml[i] != ".") {
						table1_name += dbml[i].trim();
					} else {
						is_marker_first_dot_found = true;
						continue;
					}
				}
				// Get the field name of first table
				else if (is_marker_connection_symbol_found == false) {
					if (dbml[i] != ">" && dbml[i] != "-" && dbml[i] != "<") {
						field1_name += dbml[i].trim();
					} else {
						is_marker_connection_symbol_found = true;
						connection_symbol = dbml[i] as ConnectionSymbol;
						continue;
					}
				}
				// Get the second table name 
				else if (is_market_second_dot_found == false) {
					if (dbml[i] != ".") {
						table2_name += dbml[i];
					} else {
						is_market_second_dot_found = true;
						continue;
					}
				}
				// Get the field name of second table 
				else {
					let construct = false;
					// new or whitespace not allowed unless it is the blank space before the name 
					if (dbml[i] == " " && field2_name.length == 0) {
						continue;
					} else if (dbml[i] == " " && field2_name.length > 0) {
						construct = true;
					} else if (dbml[i] != "\n") {
						field2_name += dbml[i];
					} else {
						construct = true;
					}

					if (construct) {
						// have everything for reference
						if (table1_name.trim().length == 0) {
							throw new Error("DBML parsing error: No name first table found for reference");
						}
						if (table2_name.trim().length == 0) {
							throw new Error("DBML parsing error: No name able for second tname found for reference");
						}
						if (field1_name.trim().length == 0) {
							throw new Error("DBML parsing error: No field name for first table found for reference");
						}
						if (field2_name.trim().length == 0) {
							throw new Error("DBML parsing error: No field name for second table found for reference");
						}
						if (!connection_symbol) {
							throw new Error("DBML parsing error: Not sure if relationship is one-to-one or one-to-many");
						}
						const ref: TableConnection = {
							parent_table: (connection_symbol == ">" ? table2_name : table1_name).trim(),
							parent_field: (connection_symbol == ">" ? field2_name : field1_name).trim(),
							child_table: (connection_symbol == "<" ? table2_name : table1_name).trim(),
							child_field: (connection_symbol == "<" ? field2_name : field1_name).trim(),
							one_to_one: connection_symbol == "-"
						}
						references.push(ref);

						// Reset Checks
						is_ref_keyword_found = false;
						is_ref_collon_found = false;

						is_marker_first_dot_found = false;
						is_marker_connection_symbol_found = false;
						is_market_second_dot_found = false;

						table1_name = "";
						table2_name = "";
						field1_name = "";
						field2_name = "";
						connection_symbol = undefined;
					}
				}
			}
		}
	}

	return references;
}

export function parseDBML(dbml = "") {
	if (!dbml) return {
		enums: [],
		table_groups: [],
		tables: [],
		references: []
	}

	// remove comments
	const code = removeComments(dbml);
	const references = parseReferences(code);
	const entities = parseEntities(code);
	const tables: Table[] = [];
	const table_groups: TableGroup[] = [];
	const enums: IEnum[] = entities['enum'].map(e => ({
		name: e.name.replaceAll('"', "").trim(),
		values: e.fields.split("\n").map(str => str.trim())
	}))

	// Parse Table Groups
	for (const group of entities['tablegroup']) {
		let { name, fields } = group;
		const list = fields.split("\n").map(f => f.trim()).filter(f => f != "");
		let color: string | undefined;

		if (name.includes("color") && name.includes("]")) {
			const start = name.indexOf(":") + 1
			const end = name.indexOf("]");
			color = name.substring(start, end);
			name = name.substring(0, name.indexOf("["))
		}

		table_groups.push({
			name: name.replaceAll('"', "").trim(),
			values: list,
			color: color
		})

	}

	// Parse Tables/Models
	for (const table_data of entities["table"]) {

		// remove unnecessary symbols
		const data_fields = table_data.fields.split("\n");


		const table: Table = {
			name: table_data.name.replaceAll('"', ""),
			fields: []
		}

		for (const field_index in data_fields) {
			const data_field = data_fields[field_index];

			// get field name and data type
			const [field_name, field_type] = data_field.trim().replace(/\s/gmi, " ").split(" ");

			// if there are any [] brackets for field attributes
			if (!(data_field.includes("[") && data_field.includes("]"))) {
				continue;
			}

			const field: Field = {
				name: field_name,
				type: field_type
			}

			// get brackets indices
			const start_bracket_index = data_field.indexOf("[");
			const end_bracket_index = data_field.indexOf("]");

			// syntax check
			if (start_bracket_index >= end_bracket_index) {
				continue;
			}

			//get attributes
			const attributes = data_field.toLowerCase()
				.substring(start_bracket_index, end_bracket_index + 1)
				.replace("[", "")
				.replace("]", "")
				.split(",");


			for (const attr of attributes) {
				if (attr.includes("default")) {
					// Examples
					// status varchar(20) [default: 'active'] // Default Value
					// created_at timestamp [default: now()] // Default Expression
					const value = attr.replaceAll("'", "").replaceAll('"', "").replaceAll('`', "").replace('default', "").replaceAll(":", "").trim();
					if (value === 'now()' && field_type == 'timestamp') {
						//
					} else {
						field.default = value;
					}
				} else if (attr.includes("note")) {
					// Example
					// rating integer [note: 'User rating score'] // Note/Comment
					const value = attr.replaceAll("'", "").replaceAll('"', "").replaceAll('`', "").replace('note', "").replaceAll(":", "").trim();
					field.note = value;
				} else if (attr.includes("type")) {
					// Example
					// booking_date [type: hash] // Hash Index
					const value = attr.replaceAll("'", "").replaceAll('"', "").replaceAll('`', "").replace('type', "").replaceAll(":", "").trim();
					field.type = value;
				} else if (attr.includes("minimum")) {
					// Example
					// age int [minimum: 0, maximum: 150]
					const value = attr.replaceAll("'", "").replaceAll('"', "").replaceAll('`', "").replace('minimum', "").replaceAll(":", "").trim();
					field.min = value;
				} else if (attr.includes("maximum")) {
					// Example
					// age int [minimum: 0, maximum: 150]
					const value = attr.replaceAll("'", "").replaceAll('"', "").replaceAll('`', "").replace('maximum', "").replaceAll(":", "").trim();
					field.max = value;
				}

				else if (attr.includes("not null")) {
					// Examples
					// id integer [pk, not null] // Primary Key, Not Null
					field.not_null = true;
				} else if (attr.includes("pk")) {
					// Examples
					// id integer [pk, not null] // Primary Key, Not Null
					field.pk = true;
				} else if (attr.includes("increment")) {
					// Examples
					// id integer [pk, increment]   // auto-incrementing primary key
					field.autoincrement = true;
				} else if (attr.includes("unique")) {
					// Examples
					// id integer [unique] // Primary Key, Not Null
					field.unique = true;
				} else if (attr.includes("ref")) {
					// Examples
					// user_id int [ref: > users.id] // many-to-one
					// // user_id int [ref: < users.id] // one-to-many
					// user_id int [ref: - users.id] // one-to-one
					const [ref_table, ref_field] = attr
						.replace("ref", "")
						.replace(":", "")
						.replace(">", "")
						.replace("<", "")
						.replace("-", "")
						.replace("[", "")
						.replace("]", "")
						.trim()
						.split(".")

					field.ref = {
						parent_table: attr.includes(">") ? ref_table : table.name,
						parent_field: attr.includes(">") ? ref_field : field.name,
						child_table: attr.includes(">") ? table.name : ref_table,
						child_field: attr.includes(">") ? field.name : ref_field,
						one_to_one: attr.includes("-")
					}
				}
			}

			table.fields.push(field);
		}


		//add table to list
		if (table.name) tables.push(table);
	}

	return {
		enums,
		table_groups,
		tables,
		references
	}
}

export function generateCodeFromUI(tables: TableDrawflow[], enums: IEnum[], tablegroups: TableGroup[]): string {
	let code = `/*\n\tGenerated by Dataframe\n\tUse DBML to design your database structure.\n*/\n`;



	if (enums.length) {
		code += "\n// -- Enums --"
		for (const _enum of enums) {
			code += `\nEnum ${_enum.name} {\n`
			code += "\t" + _enum.values.map(v => `${v}`).join("\n\t")
			code += "\n}\n"
		}
	}

	if (tables.length) {

		const tableMap = new Map<string, TableDrawflow>();
		const references: TableConnection[] = [];

		code += "\n// -- Tables --\n";
		for (const table of tables) {

			tableMap.set(table.name, table);

			// add the code
			code += `\nTable "${table.name}" {\n`
			for (const field of table.fields) {
				const has_attributes = field.autoincrement ||
					field.defaultvalue || field.max || field.min ||
					field.not_null || field.primarykey || field.unique ||
					field.notes

				code += "\t" + `${field.name} ${field.type}`

				// add attributes to field
				if (has_attributes) {
					code += " [";
					if (field.autoincrement) code += "increment, ";
					if (field.defaultvalue) code += `default: \`${field.defaultvalue}\`, `;
					if (field.max) code += `maximum: ${field.max}, `;
					if (field.min) code += `minimum: ${field.min}, `;
					if (field.not_null) code += `not null, `;
					if (field.primarykey) code += `pk, `;
					if (field.unique) code += `unique, `;
					if (field.notes) code += `notes: \`${field.notes}\`, `;
					code += "]";
				}

				code = code.replace(", ]", "]")
				code += "\n\t";
			}

			code += "\n}\n"
		}

		// generate reference
		for (const table of tables) {
			for (const field of table.fields) {
				if (field.foreignkey && tableMap.has(field.foreignkey)) {
					const parentTable = tableMap.get(field.foreignkey);

					// parent table has primary key
					const parentChild = parentTable.fields.find(f => f.primarykey)
					if (parentChild) {
						references.push({
							child_field: field.name,
							child_table: table.name,
							parent_field: parentChild.name,
							parent_table: parentTable.name,
							one_to_one: true
						})
					}
				}
			}
		}

		code += "\n// -- References --\n"
		// Example Ref: school.user_id > users.id
		for (const ref of references) {
			code += `Ref: ${ref.parent_table}.${ref.parent_field} < ${ref.child_table}.${ref.child_field}\n`
		}
	}

	if (tablegroups.length) {
		code += "\n// -- Table Groups --\n";
		for (const group of tablegroups) {
			code += `\nTableGroup "${group.name}" ${group.color ? `[color: ${group.color}]` : ""} {\n`
			code += "\t" + group.values.map(v => `${v}`).join("\n\t")
			code += "\n}\n"
		}
	}



	return code;
}

export function highlightSyntax(dbml: string) {
	return dbml;
}