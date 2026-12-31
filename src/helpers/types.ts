export interface Table {
    name: string,
    fields: Field[]
}

export interface IEnum {
    name: string,
    values: string[]
}

export interface TableGroup {
    name: string,
    color?: string,
    values: string[]
}
export interface EntityData {
    name: string,
    fields: string,
}

export interface TableConnection {
    parent_table: string,
    parent_field: string,
    child_table: string,
    child_field: string,
    one_to_one: boolean,
}

export interface Field {
    name: string,
    type: string,
    note?: string,
    default?: string,
    not_null?: boolean,
    pk?: boolean,
    unique?: boolean,
    ref?: TableConnection,
    autoincrement?: boolean,
    min?: string | number,
    max?: string | number,
    is_index?: boolean
}

export interface FieldDrawflow {
    name: string,
    type: string,
    unique: boolean,
    primarykey: boolean,
    autoincrement: boolean,
    not_null: boolean,
    defaultvalue: string,
    is_index: boolean,
    notes: string,
    foreignkey: string,
    min: string | number,
    max: string | number,
    index?: number,
    tableindex?: number,

    // this is used for timestampes
    primary?: boolean
}
export interface TableDrawflow {
    x: number,
    y: number,
    opened: boolean,
    name: string,
    timestamp: boolean,
    index: number | string,
    fields: FieldDrawflow[],
}

export interface NodeTableToConnect {
    tableIndex: number,
    tableToConnect: string,
    fields: FieldDrawflow[],
}

export interface Coordinate {
    x: number,
    y: number
}