import { MdCheck, MdWarning } from 'react-icons/md';
import { BookX, Clock, ClockAlertIcon, ClockArrowUp, Code, Edit2, Group, KeyRound, List, ListPlus, Numbers, Plus, SearchExclamationPoint, SearchIcon, Sparkle, Table, Trash2 } from 'lucide-react';
import { Drawer, Button, ActionIcon, Input, Accordion, Tooltip, Select, NumberInput, Divider, Badge, Tabs } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useCallback, useMemo, useRef, useState } from 'react';
import FIELD_TYPES from '../assets/datatypes.json';
import DataField from './DataField';


// Drag and Drop Dnd Kit
import { DndContext, DragOverlay, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import { verticalListSortingStrategy } from '@dnd-kit/sortable';
import { PointerSensor, KeyboardSensor, useSensor, useSensors, rectIntersection } from '@dnd-kit/core';
import ModalFieldEdit from '../modals/ModalFieldEdit';
import ModalTableForeignKeySelector from '../modals/ModalTableForeignKeySelector';
import type { FieldDrawflow, IEnum, TableDrawflow, TableGroup } from '../helpers/types';
import EnumField from './EnumField';
import { generateCodeFromUI, highlightSyntax, parseDBML } from '../helpers/dbml';
import ModalTableGroupEdit from '../modals/ModalTableGroupEdit';
import { isNameValid, isNameWithoutKeyword } from '../helpers/validations';
import { calculateCordinateForTables } from '../helpers/sortingtables';



interface ISideBarActions {
    openSideBar: boolean,
    closeSideBar: () => void,
    tables: TableDrawflow[],
    enums: IEnum[],
    tablegroups: TableGroup[],

    onTableCreated: (newTableCreated: TableDrawflow) => void,
    onTableUpdated: (tables: TableDrawflow[]) => void,

    onEnumCreated: (newTableCreated: IEnum) => void,
    onEnumUpdated: (tables: IEnum[]) => void,

    onTableGroupCreated: (newTableCreated: TableGroup) => void,
    onTableGroupUpdated: (tables: TableGroup[]) => void,
}

const DEFAULT_FIELD = {
    name: "",
    type: FIELD_TYPES[0].value,
    unique: false,
    primarykey: false,
    autoincrement: false,
    foreignkey: "",
    min: "",
    max: "",
    not_null: false,
    defaultvalue: "",
    is_index: false,
    notes: "",
}

const SideBar = (props: ISideBarActions) => {

    const [searchTables, setSearchTables] = useState('');
    const [searchEnums, setSearchEnums] = useState('');
    const [tablename, setTablename] = useState('')
    const [tableGroupName, setTableGroupName] = useState('')
    const [tableGroupEdit, setTableGroupEdit] = useState<TableGroup | null>(null)
    const [enumValueName, setEnumValueName] = useState("")
    const [tableGroupValueName, setTableGroupValueName] = useState("")
    const [tablefield, setTableField] = useState<FieldDrawflow>(DEFAULT_FIELD)
    const [editField, setEditField] = useState<FieldDrawflow | null>(null);
    const [tableListOfForeignKeys, setForeignKeyOptions] = useState<{ label: string, value: string }[]>([]);
    const [selectedFieldsSet, setSelectedFieldsSet] = useState(new Set<string>());
    const [dbml, setDBML] = useState("");
    const dbmlCode = useMemo(() => highlightSyntax(dbml
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')), [dbml])
    const linesOfCode = useMemo(() => dbml.split("\n").length, [dbml]);

    const [tabSelected, setTabSelected] = useState("tables")

    // Reference to UI elements
    const refCodeEditor = useRef<HTMLPreElement | null>(null);
    const refTextArea = useRef<HTMLTextAreaElement | null>(null);
    const refLineNumber = useRef<HTMLDivElement | null>(null);

    // Drag and Drop Dnd Kit
    const [dragId, setDragId] = useState(null);
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor)
    );

    const handleDragStart = (event: DragStartEvent) => setDragId(event.active.id);

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        setDragId(null);
        if (!over || active.id === over.id) return;
        const oldIndex = parseInt(active.id.toString().split("-")[1])
        const newIndex = parseInt(over.id.toString().split("-")[1])
        if (oldIndex === -1 || newIndex === -1) return;
        const tableIndex = parseInt(active.id.toString().split("-")[0])
        const [moved] = props.tables[tableIndex].fields.splice(oldIndex, 1);
        props.tables[tableIndex].fields.splice(newIndex, 0, moved);
        props.onTableUpdated([...props.tables]);
    };

    // Search filtered list
    const filteredTables = useMemo(() => props.tables
        .map((t, idx) => ({ ...t, index: idx }))
        .filter((table) => !searchTables.trim() || table.name.toLowerCase().includes(searchTables.toLowerCase())),
        [props.tables, searchTables])

    const filteredEnums = useMemo(() => props.enums
        .map((t, idx) => ({ ...t, index: idx }))
        .filter((_enum) => !searchEnums.trim() || _enum.name.toLowerCase().includes(searchEnums.toLowerCase())),
        [props.enums, searchEnums])

    // Get Foreign Option when edting a field for a table
    const foreignKeyOptions = useMemo(() => !editField ? [] : [
        { label: "<NONE>", value: "" },
        ...props.tables
            .filter((t, i) => i != editField.tableindex && t.fields.some(f => f.primarykey && f.type == editField.type))
            .map(t => ({ label: t.name, value: t.name }))
    ], [editField, props.tables]);

    const tableNotInGroups = useMemo(() => {
        const set = new Set<string>();
        for (const group of props.tablegroups) {
            for (const tablename of group.values) {
                set.add(tablename);
            }
        }
        return props.tables.filter(t => !set.has(t.name)).map(t => t.name);
    }, [props.tablegroups, props.tables])


    const invalidName = useCallback((name: string) => {
        if (name.includes(" ")) return true;
        if (!name || !name.trim()) return false;
        if (!isNameValid(name)) {
            return true;
        }
        return false;
    }, []);


    const onCodeEditScroll = useCallback(() => {
        if (!refCodeEditor.current || !refTextArea.current || !refLineNumber.current) return;
        // match the scroll

        // editor
        refCodeEditor.current.scrollLeft = refTextArea.current.scrollLeft;
        refCodeEditor.current.scrollTop = refTextArea.current.scrollTop;

        // line numbers
        refLineNumber.current.scrollLeft = refTextArea.current.scrollLeft;
        refLineNumber.current.scrollTop = refTextArea.current.scrollTop;

    }, [refCodeEditor, refTextArea])


    const onAddTable = useCallback((name: string) => {
        if (!name || !name.trim()) return;

        if (name.includes(" ")) {
            return notifications.show({
                title: "Invalid Table Name",
                message: "No whitesplaces in table name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // validate name
        if (!isNameValid(name)) {
            return notifications.show({
                title: "Invalid Table Name",
                message: "Please enter a valid table name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (!isNameWithoutKeyword(name)) {
            return notifications.show({
                title: "Name is a keyword",
                message: "The name you have select is reserved as a keyword",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (props.tables.some(t => t.name == name)) return;

        const table: TableDrawflow = { index: props.tables.length, x: 90, y: 90, opened: true, name, timestamp: false, fields: [] }
        props.onTableCreated(table);
        setTablename('');

        //refocus on field
        const input = document.getElementById('tablefield');
        if (input) input.focus();

        return notifications.show({ title: "Table Added", message: `${name} was added successfully`, color: "green", position: "top-right", icon: <MdCheck /> })
    }, [props.tables]);

    const onAddField = useCallback(async (tableIndex: string, field: any) => {

        if (!field.name) return;

        // validate name
        if (!isNameValid(field.name)) {
            return notifications.show({
                title: "Invalid Field Name",
                message: "Please enter a valid field name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (field.name.includes(" ")) {
            return notifications.show({
                title: "Invalid Field Name",
                message: "No whitesplaces in field name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // check if it already exists
        if (props.tables[tableIndex].fields.some(f => f.name == field.name)) {
            return notifications.show({
                title: "Field already exists",
                message: `${field.name} already exists in the ${props.tables[tableIndex].name} Table`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            });
        }

        // check for primary keys
        if (props.tables[tableIndex].fields.some((f) => f.primarykey && field.primarykey)) {
            return notifications.show({
                title: "Primary Key already exists",
                message: "There is a primary key already in this table",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // check for foreign keys
        if (props.tables[tableIndex].fields.some((f) => f.foreignkey && field.foreignkey)) {
            return notifications.show({
                title: "Foreign Key already exists",
                message: "There is a primary key already in this table",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // Check min and max are avlue
        if (field.min != '' && field.max != '') {
            if (isNaN(field.min)) {
                return notifications.show({
                    title: "Invalid min value",
                    message: `${field.name}'s max value should be a number`,
                    color: "orange", position: "top-right",
                    icon: <MdWarning />
                });
            }

            if (isNaN(field.max)) {
                return notifications.show({
                    title: "Invalid max value",
                    message: `${field.name}'s max value should be a number`,
                    color: "orange", position: "top-right",
                    icon: <MdWarning />
                });
            }
            const max = parseFloat(field.max);
            const min = parseFloat(field.min)
            if (max <= min) {
                return notifications.show({
                    title: "Invalid max and min values",
                    message: `${field.name}'s max value should be greater than the min value`,
                    color: "orange", position: "top-right",
                    icon: <MdWarning />
                });
            }
        }

        props.tables[tableIndex].fields.push(field);
        props.onTableUpdated([...props.tables]);
        setTableField(DEFAULT_FIELD)

        //refocus on input
        const input = document.getElementById('fieldinput-' + tableIndex);
        if (input) input.focus();

        notifications.show({
            title: "Field Added",
            message: `${field.name} was added successfully`,
            color: "green", position: "top-right",
            icon: <MdCheck />
        })
    }, [props.tables])


    const onRemoveMultipleFields = useCallback(async () => {
        let fieldsWithPrimaryKeys = 0;
        const primaryKeyTables = new Set();
        const tableMap = {}// {tableIndex: [fieldIds]}
        const setKeys = Array.from(selectedFieldsSet.values());

        for (const id of setKeys) {
            const [tableIndex, fieldIndex] = id.split('-');

            // construct map
            if (tableMap[tableIndex]) tableMap[tableIndex].push(parseInt(fieldIndex));
            else tableMap[tableIndex] = [parseInt(fieldIndex)];

            // check for primary key
            if (props.tables[tableIndex].fields[fieldIndex].primarykey) {
                primaryKeyTables.add(props.tables[tableIndex].name)
                fieldsWithPrimaryKeys++;
            }
        }

        const tableCount = Object.keys(tableMap).length
        if (fieldsWithPrimaryKeys > 0) {
            const result = await swal({
                title: "Remove Fields",
                text: `Are you sure you want to remove ${selectedFieldsSet.size} field(s) from ${tableCount} table(s)? ${fieldsWithPrimaryKeys} field(s) with PRIMARY KEYS!`,
                icon: "warning",
                buttons: ['No', 'Yes']
            });

            if (!result) return;


            // clear all foreign keys that have references to any of the primary keys selected
            for (const i in props.tables) {
                for (const j in props.tables[i].fields) {
                    if (primaryKeyTables.has(props.tables[i].fields[j].foreignkey)) {
                        props.tables[i].fields[j].foreignkey = '';
                    }
                }
            }

        } else {
            const result = await swal({
                title: "Remove Fields",
                text: `Are you sure you want to remove ${selectedFieldsSet.size} field(s) from ${tableCount} table(s)?`,
                icon: "warning",
                buttons: ['No', 'Yes']
            });
            if (!result) return;
        }

        const tableIndices = Object.keys(tableMap)

        for (const tableIndex of tableIndices) {
            const fieldIndices = tableMap[tableIndex];
            const fieldSet = new Set();
            for (const i of fieldIndices) fieldSet.add(i);
            props.tables[tableIndex].fields = props.tables[tableIndex].fields.filter((f, i) => !fieldSet.has(i))
        }

        setSelectedFieldsSet(new Set());
        props.onTableUpdated([...props.tables]);


        // remove fields
        notifications.show({
            title: "Fields Removed",
            message: `${selectedFieldsSet.size} field(s) removed`,
            color: "green", position: "top-right",
            icon: <MdCheck />
        })


    }, [selectedFieldsSet, props.tables])


    const onTableTimestamp = useCallback(async (index: number) => {
        props.tables[index].timestamp = !props.tables[index].timestamp;
        props.onTableUpdated([...props.tables]);
        const on = props.tables[index].timestamp;

        notifications.show({
            title: `Timestamps ${on ? "Set" : "Removed"}`,
            message: `${props.tables[index].name} has timestamps turned ${on ? "ON" : "OFF"}`,
            color: "green",
            position: "top-right",
            icon: on ? <ClockArrowUp /> : <ClockAlertIcon />
        });
    }, [props.tables]);

    const onRenameTable = useCallback(async (index: number) => {

        const table = props.tables[index];

        const name = await swal({
            title: `Rename ${table.name}`,
            text: `Enter the name of the table`,
            icon: "info",
            buttons: ['Cancel', 'Rename'],
            content: {
                element: "input",
                attributes: {
                    value: table.name,
                    placeholder: "Table Name...",

                }
            }
        })

        if (!name) return;


        // validate name
        if (!isNameValid(name)) {
            return notifications.show({
                title: "Invalid Table Name",
                message: "Please enter a valid table name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (props.tables.some(t => t.name == name)) {
            return notifications.show({
                title: "Table already exists",
                message: `${name} already exists in your list`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            });
        }

        if (!isNameWithoutKeyword(name)) {
            return notifications.show({
                title: "Name is a keyword",
                message: "The name you have select is reserved as a keyword",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // Update table 
        props.tables[index].name = name;
        props.onTableUpdated([...props.tables]);

        // update table name in table groups
        for (const groupIndex in props.tablegroups) {
            const group = props.tablegroups[groupIndex];
            const i = group.values.indexOf(table.name);
            if (i != -1) {
                props.tablegroups[groupIndex].values[i] = name;
                props.onTableGroupUpdated([...props.tablegroups])
                break;
            }
        }

    }, [props.tables, props.tablegroups]);


    const onRemoveTable = useCallback(async (table: TableDrawflow) => {

        const field = table.fields.find(f => f.primarykey);

        if (field && field.primarykey) {
            const tName = table.name;
            const list = props.tables.filter(t => t.fields.some(f => f.foreignkey == tName)).map(t => t.name);
            if (list.length > 0) {
                const remove = await swal({
                    title: `Remove Table`,
                    text: `Are you sure you want remove Table '${tName}. ${list.length} foreign key(s) connected to this table.`,
                    icon: "warning",
                    buttons: {
                        cancel: true,
                        remove: {
                            text: "Just Remove Table",
                            value: "remove",
                        },
                        removeAll: {
                            text: "Remove with Connected Tables",
                            value: "removeAll",
                        }
                    }
                })
                if (!remove) return;

                if (remove == 'remove') {
                    for (const i in props.tables) {
                        for (const j in props.tables[i].fields) {
                            if (props.tables[i].fields[j].foreignkey == tName) {
                                props.tables[i].fields[j].foreignkey = '';
                            }
                        }
                    }
                    props.onTableUpdated(props.tables.filter(t => t.name != table.name))
                } else if (remove == 'removeAll') {
                    props.onTableUpdated(props.tables.filter(t => t.name != table.name && !t.fields.some(f => f.foreignkey == tName)))
                }

                return notifications.show({
                    title: "Table Removed",
                    message: "Field was removed",
                    color: "green", position: "top-right",
                    icon: <MdCheck />
                })
            }
        }

        const result = await swal({
            title: `Remove ${table.name}`,
            text: `Are you sure you want remove Table '${table.name}'`,
            icon: "warning",
            buttons: ['Cancel', 'Remove']
        })

        if (!result) return;
        props.onTableUpdated(props.tables.filter(t => t.name != table.name))

        // update table name in table groups
        for (const groupIndex in props.tablegroups) {
            const group = props.tablegroups[groupIndex];
            const i = group.values.indexOf(table.name);
            if (i != -1) {
                props.onTableGroupUpdated(props.tablegroups.filter((_g, gIndex) => gIndex != Number(groupIndex)));
                break;
            }
        }

    }, [props.tables, props.tablegroups]);

    const onPrimaryKey = useCallback((tableindex: number, field: any) => {
        if (props.tables[tableindex].fields.some((f: any) => f.primarykey)) return notifications.show({
            title: "Primary Key Exist",
            message: `${props.tables[tableindex].name} already has a primary key`,
            color: "orange", position: "top-right",
            icon: <MdWarning />
        });
        setTableField({ ...field, primarykey: !field.primarykey })
    }, [props.tables]);

    const onForeignKeyField = useCallback((tableindex: number, field: any) => {
        if (field.primarykey) return notifications.show({
            title: "Field Issue",
            message: "This field is already a primary key",
            color: "orange", position: "top-right",
            icon: <MdWarning />
        });

        if (props.tables[tableindex].fields.some(f => f.foreignkey)) return notifications.show({
            title: "Foreign Key Exist",
            message: `${props.tables[tableindex].name} already has a foreign key`,
            color: "orange", position: "top-right",
            icon: <MdWarning />
        });

        setForeignKeyOptions(
            [
                { label: "<NONE>", value: "" },
                ...props.tables
                    .filter((t, i) => tableindex != i && t.fields.some(f => f.primarykey && f.type == field.type))
                    .map(t => ({ label: t.name, value: t.name }))
            ]
        )

    }, [props.tables])


    const onSelectedField = useCallback((tableIndex: number, fieldIndex: number, checked: boolean) => {
        setSelectedFieldsSet(prev => {
            if (checked) {
                prev.add(`${tableIndex}-${fieldIndex}`)
            } else {
                prev.delete(`${tableIndex}-${fieldIndex}`)
            }
            return new Set(prev);
        })
    }, [])


    const onRemoveField = useCallback(async (tableIndex: number, fieldIndex: number) => {
        const field = props.tables[tableIndex].fields[fieldIndex];

        if (field.primarykey) {
            const tName = props.tables[tableIndex].name;
            const list = props.tables.filter(t => t.fields.some(f => f.foreignkey == tName)).map(t => t.name);
            if (list.length > 0) {
                const remove = await swal({
                    title: `Remove Field`,
                    text: `Are you sure you want remove '${field.name}' from Table '${props.tables[tableIndex].name}. ${list.length} foreign key(s) connected to this field.`,
                    icon: "warning",
                    buttons: {
                        cancel: true,
                        remove: {
                            text: "Just Remove Field",
                            value: "remove",
                        },
                        removeAll: {
                            text: "Remove with Connected Tables",
                            value: "removeAll",
                        }
                    }
                })
                if (!remove) return;

                if (remove == 'remove') {
                    for (const i in props.tables) {
                        for (const j in props.tables[i].fields) {
                            if (props.tables[i].fields[j].foreignkey == tName) {
                                props.tables[i].fields[j].foreignkey = '';
                            }
                        }
                    }
                    props.tables[tableIndex].fields = props.tables[tableIndex].fields.filter((f, i) => i != fieldIndex);
                    props.onTableUpdated([...props.tables]);
                } else if (remove == 'removeAll') {
                    props.tables[tableIndex].fields = props.tables[tableIndex].fields.filter((f, i) => i != fieldIndex);
                    props.onTableUpdated(props.tables.filter(t => !t.fields.some(f => f.foreignkey == tName)));
                }

                return notifications.show({
                    title: "Field Removed",
                    message: "Field was removed",
                    color: "green", position: "top-right",
                    icon: <MdCheck />
                })
            }
        }

        const result = await swal({
            title: `Remove Field`,
            text: `Are you sure you want remove '${field.name}' from Table '${props.tables[tableIndex].name}'`,
            icon: "warning",
            buttons: ['Cancel', 'Remove']
        })
        if (!result) return;

        props.tables[tableIndex].fields = props.tables[tableIndex].fields.filter((f, i) => i != fieldIndex);
        props.onTableUpdated([...props.tables]);
    }, [props.tables])

    const onEditField = (field: FieldDrawflow) => {
        setEditField(field);
    }


    /** Table Groups */
    const onAddTableGroup = useCallback((name: string) => {
        if (!name || !name.trim()) return;

        if (name.includes(" ")) {
            return notifications.show({
                title: "Invalid Enum Name",
                message: "No whitesplaces in enum name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // validate name
        if (!isNameValid(name)) {
            return notifications.show({
                title: "Invalid Enum Name",
                message: "Please enter a valid enum name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (props.tablegroups.some(t => t.name == name)) {
            return notifications.show({
                title: "Exists Already",
                message: "This table group name already exists",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        const tablegroup: TableGroup = { name, values: [], color: "" }
        props.onTableGroupCreated(tablegroup);
        setTableGroupName('');


        return notifications.show({ title: "Table Group Added", message: `${name} was added successfully`, color: "green", position: "top-right", icon: <MdCheck /> })
    }, [props.tablegroups])

    const onRemoveTableGroup = useCallback(async (e: TableGroup) => {

        const remove = await swal({
            title: `Remove Table Group`,
            text: `Are you sure you want remove Table Group '${e.name}.`,
            icon: "warning",
            buttons: ["Cancel", "Remove Enum"]
        })
        if (!remove) return;

        props.onTableGroupUpdated(props.tablegroups.filter(t => t.name != e.name))

        return notifications.show({
            title: "Enum Removed",
            message: "Enum was removed",
            color: "green", position: "top-right",
            icon: <MdCheck />
        })


    }, [props.tablegroups]);

    const onAddTableGroupValue = useCallback((name: string, groupIndex: number) => {
        // validate name
        if (!isNameValid(name)) {
            notifications.show({
                title: "Invalid Name",
                message: "Please enter a valid enum value name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
            return;
        }

        const valueExists = props.tablegroups[groupIndex].values.some(v => v == name);
        if (valueExists) {
            notifications.show({
                title: name + " exist",
                message: `${name} already exists`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
            return;
        }

        //refocus on input
        const input = document.getElementById('groupinput-' + groupIndex) as HTMLInputElement;
        if (input) {
            setTableGroupValueName("")
            input.focus();
        }

        props.tablegroups[groupIndex].values.push(name);
        props.onTableGroupUpdated([...props.tablegroups]);
    }, [props.tablegroups]);

    const onRemoveTableGroupValue = useCallback(async (groupIndex: number, valueIndex: number) => {
        const value = props.tablegroups[groupIndex].values[valueIndex];
        if (!value) return;

        const tName = props.tablegroups[groupIndex].name;

        const remove = await swal({
            title: `Remove Table Entry`,
            text: `Are you sure you want remove '${value}' from Table Group '${tName}.`,
            icon: "warning",
            buttons: ['Cancel', 'Remove']
        })
        if (!remove) return;

        props.tablegroups[groupIndex].values = props.tablegroups[groupIndex].values.filter((f, i) => i != valueIndex);
        props.onTableGroupUpdated([...props.tablegroups]);

        notifications.show({
            title: "Table Entry Removed",
            message: "Table Entry was removed from table group",
            color: "green", position: "top-right",
            icon: <MdCheck />
        })
    }, [props.tablegroups]);


    /** Enums */

    const onAddEnum = useCallback((name: string) => {
        if (!name || !name.trim()) return;

        if (name.includes(" ")) {
            return notifications.show({
                title: "Invalid Enum Name",
                message: "No whitesplaces in enum name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        // validate name
        if (!isNameValid(name)) {
            return notifications.show({
                title: "Invalid Enum Name",
                message: "Please enter a valid enum name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (props.enums.some(t => t.name == name)) {
            return notifications.show({
                title: "Exists Already",
                message: "This enum name already exists",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (!isNameWithoutKeyword(name)) {
            return notifications.show({
                title: "Name is a keyword",
                message: "The name you have select is reserved as a keyword",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        const e: IEnum = { name, values: [] }
        props.onEnumCreated(e);
        setTablename('');

        //refocus on field
        const input = document.getElementById('enumfield');
        if (input) input.focus();

        return notifications.show({ title: "Enum Added", message: `${name} was added successfully`, color: "green", position: "top-right", icon: <MdCheck /> })
    }, [props.enums]);

    const onAddEnumValue = useCallback((name: string, enumIndex: number) => {
        // validate name
        if (!isNameValid(name)) {
            notifications.show({
                title: "Invalid Name",
                message: "Please enter a valid enum value name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
            return;
        }

        const valueExists = props.enums[enumIndex].values.some(v => v == name);
        if (valueExists) {
            notifications.show({
                title: name + " exist",
                message: `${name} already exists`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
            return;
        }

        //refocus on input
        const input = document.getElementById('enuminput-' + enumIndex) as HTMLInputElement;
        if (input) {
            setEnumValueName("")
            input.focus();
        }

        props.enums[enumIndex].values.push(name);
        props.onEnumUpdated([...props.enums]);
    }, [props.enums]);

    const onRenameEnum = useCallback(async (index: number) => {
        const e = props.enums[index];
        const name = await swal({
            title: `Rename ${e.name}`,
            text: `Enter the name of the enum`,
            icon: "info",
            buttons: ['Cancel', 'Rename'],
            content: {
                element: "input",
                attributes: {
                    value: e.name,
                    placeholder: "Enum Name...",

                }
            }
        })

        if (!name) return;


        // validate name
        if (!isNameValid(name)) {
            return notifications.show({
                title: "Invalid Enum Name",
                message: "Please enter a valid table name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (props.enums.some(t => t.name == name)) {
            return notifications.show({
                title: "Enum already exists",
                message: `${name} already exists in your list`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            });
        }

        if (!isNameWithoutKeyword(name)) {
            return notifications.show({
                title: "Name is a keyword",
                message: "The name you have select is reserved as a keyword",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        //update fields with reference to enum
        const tablefieldsToUpdate: { tableIndex: number, fieldIndex: number }[] = [];
        for (const i in props.tables) {
            for (const j in props.tables[i].fields) {
                if (props.tables[i].fields[j].type == props.enums[index].name) {
                    tablefieldsToUpdate.push({
                        tableIndex: Number(i),
                        fieldIndex: Number(j),
                    });
                }
            }
        }

        // update enums
        props.enums[index].name = name;
        props.onEnumUpdated([...props.enums]);

        // update all references of enum in tables
        for (const change of tablefieldsToUpdate) {
            const i = change.tableIndex;
            const j = change.fieldIndex;
            props.tables[i].fields[j].type = name;
        }
        props.onTableUpdated([...props.tables]);

    }, [props.enums, props.tables]);

    const onRemoveEnum = useCallback(async (e: IEnum) => {

        const remove = await swal({
            title: `Remove Enum`,
            text: `Are you sure you want remove Enum '${e.name}.`,
            icon: "warning",
            buttons: ["Cancel", "Remove Enum"]
        })
        if (!remove) return;

        props.onEnumUpdated(props.enums.filter(t => t.name != e.name))

        return notifications.show({
            title: "Enum Removed",
            message: "Enum was removed",
            color: "green", position: "top-right",
            icon: <MdCheck />
        })

    }, [props.enums]);

    const onRemoveEnumValue = useCallback(async (enumIndex: number, valueIndex: number) => {
        const value = props.enums[enumIndex].values[valueIndex];
        if (!value) return;

        const tName = props.enums[enumIndex].name;

        const remove = await swal({
            title: `Remove Enum Value`,
            text: `Are you sure you want remove '${value}' from Enum '${tName}.`,
            icon: "warning",
            buttons: ['Cancel', 'Remove']
        })
        if (!remove) return;

        props.enums[enumIndex].values = props.enums[enumIndex].values.filter((f, i) => i != valueIndex);
        props.onEnumUpdated([...props.enums]);

        notifications.show({
            title: "Enum Value Removed",
            message: "Enum Value was removed",
            color: "green", position: "top-right",
            icon: <MdCheck />
        })

    }, [props.enums])

    const onEditEnumValue = useCallback(async (enumIndex: number, valueIndex: number) => {
        const value = props.enums[enumIndex].values[valueIndex];
        const name = await swal({
            title: `Rename ${value} from Enum`,
            text: `Enter the name of the enum value`,
            icon: "info",
            buttons: ['Cancel', 'Rename'],
            content: {
                element: "input",
                attributes: {
                    value: value,
                    placeholder: "Enum Value Name...",

                }
            }
        })

        if (!name) return;


        // validate name
        if (!isNameValid(name)) {
            notifications.show({
                title: "Invalid Enum Value Name",
                message: "Please enter a valid enum name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
            return;
        }

        if (props.enums[enumIndex].values.some(v => v == name)) {
            notifications.show({
                title: "Enum Value already exists",
                message: `${name} already exists in your list`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            });
            return;
        }

        props.enums[enumIndex].values[valueIndex] = name;
        props.onEnumUpdated([...props.enums]);
    }, [props.enums]);



    /** Code - UI */
    const onUpdateUICode = useCallback(async (action: "code" | "ui") => {

        if (action == "code") {
            const result = await swal({
                title: "Update Code from GUI?",
                text: "Do you want to overwrite the code with changes from the GUI?",
                icon: "info",
                buttons: ["No", "Yes"]
            });
            if (!result) return;
            const code = generateCodeFromUI(props.tables, props.enums, props.tablegroups);
            setDBML(code);
            notifications.show({
                title: "Code Updated",
                message: "Code has been update from the GUI values",
                color: "green", position: "top-right",
                icon: <MdCheck />
            })
        } else if (action == "ui") {
            const result = await swal({
                title: "Update GUI from Code?",
                text: "Do you want to overwrite the GUI with changes from the code?",
                icon: "info",
                buttons: ["No", "Yes"]
            });
            if (!result) return;
            const { enums, tables, references, table_groups } = parseDBML(dbml);

            const map_child_table_to_parent = new Map<string, string>();
            for (const r of references) {
                if (!r.parent_table) continue;
                if (!r.parent_field) continue;
                if (!r.child_field) continue;
                if (!r.child_field) continue;

                const key = `${r.child_table}-${r.child_field}`;
                const value = r.parent_table;
                map_child_table_to_parent.set(key, value);
            }

            const drawflowTables: TableDrawflow[] = tables
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((t, index) => ({
                    x: index * 100,
                    y: index * 50,
                    index: index,
                    name: t.name,
                    opened: true,
                    timestamp: false,
                    fields: t.fields.map((f, i) => ({
                        name: f.name,
                        type: f.type,
                        unique: f.unique,
                        primarykey: f.pk,
                        foreignkey: map_child_table_to_parent.get(`${t.name}-${f.name}`) || "",
                        autoincrement: f.autoincrement,
                        min: f.min,
                        max: f.max,
                        not_null: f.not_null,
                        defaultvalue: f.default,
                        is_index: f.is_index,
                        notes: f.note,
                        index: i,
                        tableindex: index
                    }))
                }));
            // update coordinates for table
            const coordinates = calculateCordinateForTables(references)
            for (const i in drawflowTables) {
                if (coordinates.has(drawflowTables[i].name)) {
                    const coord = coordinates.get(drawflowTables[i].name)
                    drawflowTables[i].x = coord.x;
                    drawflowTables[i].y = coord.y;
                }
            }
            props.onTableUpdated(drawflowTables);
            props.onEnumUpdated(enums);
            props.onTableGroupUpdated(table_groups)


            notifications.show({
                title: "GUI Updated",
                message: "GUI has been update from the DBML code",
                color: "green", position: "top-right",
                icon: <MdCheck />
            })
        }

    }, [props.enums, props.tables, dbml])

    return (
        <aside>
            <Drawer opened={props.openSideBar} onClose={props.closeSideBar} title={
                (tabSelected == "tables" || tabSelected == "enums") ? <div className='tour-create-table flex gap-2'>
                    <Input
                        error={invalidName(tablename)}
                        id={tabSelected == "tables" ? "tablefield" : "enumfield"}
                        placeholder={tabSelected == "tables" ? 'Table Name' : 'Enum Name'}
                        leftSection={tabSelected == "tables" ? <Table /> : <List />}
                        maxLength={100} value={tablename}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                if (tabSelected == "tables") {
                                    onAddTable(tablename)
                                } else {
                                    onAddEnum(tablename)
                                }
                            }
                        }}
                        onChange={e => setTablename(e.target.value)}
                        rightSectionPointerEvents="all"
                        rightSection={
                            <ActionIcon
                                variant='filled'
                                color='#104e64'
                                size='md'

                                onClick={() => tabSelected == "tables" ? onAddTable(tablename) : onAddEnum(tablename)}>
                                <Plus />
                            </ActionIcon>
                        }
                    />
                    {tabSelected == "tables" ? <Input
                        error={invalidName(tableGroupName)}
                        placeholder='Group Name'
                        leftSection={<Group />}
                        maxLength={100} value={tableGroupName}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                onAddTableGroup(tableGroupName)
                            }
                        }}
                        onChange={e => setTableGroupName(e.target.value)}
                        rightSectionPointerEvents="all"
                        rightSection={
                            <ActionIcon
                                variant='filled'
                                color='#104e64'
                                size='md'

                                onClick={() => onAddTableGroup(tableGroupName)}>
                                <ListPlus />
                            </ActionIcon>
                        }
                    /> : null}
                    {selectedFieldsSet.size > 0 ? <div className='flex gap-2 justify-end items-center'>
                        <Button variant='outline' color="dark" size="xs" radius="md" onClick={() => setSelectedFieldsSet(new Set())}>Cancel</Button>
                        <Button variant='filled' color="dark" size="xs" radius="md" leftSection={<Trash2 size={12} />} onClick={onRemoveMultipleFields}>Remove All</Button>
                    </div> : null}
                </div> :
                    <div>
                        {tabSelected == "dbml" ?
                            <div className='flex gap-2'>
                                <Button onClick={() => onUpdateUICode("code")} variant='outline' color="#104e64" size="xs" radius="md">Update Code from GUI</Button>
                                <Button onClick={() => onUpdateUICode("ui")} variant='filled' color="#104e64" size="xs" radius="md">Update GUI from Code</Button>
                            </div> : null}
                    </div>
            }>
                <Tabs value={tabSelected} onChange={e => setTabSelected(e)} color='teal'>
                    <Tabs.List>
                        <Tabs.Tab value="tables" leftSection={<Table size={12} />}>
                            Tables
                        </Tabs.Tab>
                        <Tabs.Tab value="enums" leftSection={<List size={12} />}>
                            Enums
                        </Tabs.Tab>
                        <Tabs.Tab value="dbml" leftSection={<Code size={12} />}>
                            DBML Code
                        </Tabs.Tab>
                    </Tabs.List>

                    <Tabs.Panel value="tables">
                        <div className='flex flex-col py-2 gap-3 h-[90vh]'>


                            {/* Search */}
                            <Input.Wrapper className='tour-search-table' label="">
                                <Input placeholder='Search for Tables...' maxLength={100} leftSection={<SearchIcon />} radius={"md"} type='search' value={searchTables} onChange={e => setSearchTables(e.target.value)} />
                            </Input.Wrapper>


                            {/* Tables */}
                            <div className='tour-tables flex flex-col gap-2 overflow-y-scroll min-h-4/5 bg-slate-50 p-2 rounded-2xl border-slate-100'>
                                <Accordion chevronPosition="left" variant="contained" radius="md" defaultValue="">
                                    {filteredTables.map((table) =>
                                        <Accordion.Item key={table.name} value={table.name}>
                                            <Accordion.Control>
                                                <div className='grid grid-cols-2'>
                                                    <div className='w-full flex items-center gap-2'>
                                                        <Badge color="#0b3f54" size='md'>{table.fields.length.toString()}</Badge>
                                                        {table.name}
                                                    </div>
                                                    <div className='w-full gap-2 flex justify-end items-center'>

                                                        <Tooltip label="Table should have Timestamp?">
                                                            <div className={`border ${table.timestamp ? 'border-teal-500' : 'border-gray-500'} rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => onTableTimestamp(table.index)}>
                                                                <Clock size={14} color={table.timestamp ? 'teal' : undefined} />
                                                            </div>
                                                        </Tooltip>

                                                        <Tooltip label={`Rename Table`}>
                                                            <div className={`border border-gray-500 rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => onRenameTable(table.index)} >
                                                                <Edit2 size={14} />
                                                            </div>
                                                        </Tooltip>

                                                        <Tooltip label={`Remove ${table.name}`}>
                                                            <div className={`border border-gray-500 rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => onRemoveTable(table)} >
                                                                <Trash2 size={14} />
                                                            </div>
                                                        </Tooltip>
                                                    </div>
                                                </div>
                                            </Accordion.Control>
                                            <Accordion.Panel>
                                                <div className="flex gap-2 items-center">
                                                    <div className="flex flex-col gap-2 w-full">
                                                        <div className="flex gap-2  items-center">
                                                            <Input error={invalidName(tablefield.name)} onKeyDown={(e) => { if (e.key === 'Enter') onAddField(table.index.toString(), tablefield) }} id={'fieldinput-' + table.index} placeholder='Field Name' value={tablefield.name} onChange={e => setTableField({ ...tablefield, name: e.target.value })} />
                                                            <Select placeholder="Data Type" value={tablefield.type} onChange={(fieldtype) => setTableField({ ...tablefield, type: fieldtype })} data={[...FIELD_TYPES, ...props.enums.map(e => ({ label: e.name, value: e.name }))]} />
                                                            <ActionIcon onClick={() => onAddField(table.index.toString(), tablefield)} variant='filled' color='#104e64'><Plus /></ActionIcon>
                                                        </div>

                                                        {/* Field Options */}
                                                        <div className="flex gap-2 items-center">

                                                            <Tooltip label="Primary Key">
                                                                <ActionIcon onClick={() => onPrimaryKey(table.index, tablefield)} disabled={tablefield.type == 'boolean'} variant={tablefield.primarykey ? 'filled' : 'outline'} size="sm" color='orange' radius="lg">
                                                                    <KeyRound size={12} />
                                                                </ActionIcon>
                                                            </Tooltip>
                                                            <Tooltip label="Foreign Key">
                                                                <ActionIcon onClick={() => onForeignKeyField(table.index, tablefield)} disabled={tablefield.type == 'boolean'} variant={tablefield.foreignkey ? 'filled' : 'outline'} size="sm" color='indigo' radius="lg">
                                                                    <KeyRound size={12} />
                                                                </ActionIcon>
                                                            </Tooltip>
                                                            <Tooltip label="Field should be unique">
                                                                <ActionIcon onClick={() => setTableField({ ...tablefield, unique: !tablefield.unique })} disabled={tablefield.type == 'boolean'} variant={tablefield.unique ? 'filled' : 'outline'} size="sm" color='grape' radius="lg">
                                                                    <Sparkle size={12} />
                                                                </ActionIcon>
                                                            </Tooltip>
                                                            <Tooltip label="Auto Increment">
                                                                <ActionIcon onClick={() => setTableField({ ...tablefield, autoincrement: !tablefield.autoincrement })} disabled={tablefield.type == 'boolean'} variant={tablefield.autoincrement ? 'filled' : 'outline'} size="sm" color='pink' radius="lg">
                                                                    <Numbers size={12} />
                                                                </ActionIcon>
                                                            </Tooltip>
                                                            <NumberInput allowDecimal={tablefield.type == 'float'} radius="lg" size="xs" disabled={tablefield.type == 'boolean'} placeholder='Min' value={tablefield.min} onChange={v => setTableField({ ...tablefield, min: v.toString() })} />
                                                            <NumberInput allowDecimal={tablefield.type == 'float'} radius="lg" size="xs" disabled={tablefield.type == 'boolean'} placeholder='Max' value={tablefield.max} onChange={v => setTableField({ ...tablefield, max: v.toString() })} />
                                                        </div>

                                                        {/* Extra Field Options */}
                                                        <div className="flex gap-2 items-center">

                                                            <Tooltip label="Not Null">
                                                                <ActionIcon onClick={() => setTableField({ ...tablefield, not_null: !tablefield.not_null })} disabled={tablefield.type == 'boolean'} variant={tablefield.not_null ? 'filled' : 'outline'} size="sm" color='red' radius="lg">
                                                                    <BookX size={12} />
                                                                </ActionIcon>
                                                            </Tooltip>
                                                            <Tooltip label="Is Index?">
                                                                <ActionIcon onClick={() => setTableField({ ...tablefield, is_index: !tablefield.is_index })} disabled={tablefield.type == 'boolean'} variant={tablefield.is_index ? 'filled' : 'outline'} size="sm" color='darkgreen' radius="lg">
                                                                    <SearchExclamationPoint size={12} />
                                                                </ActionIcon>
                                                            </Tooltip>
                                                            <Input radius="lg" size="xs" disabled={tablefield.type == 'boolean'} placeholder='Default Value' value={tablefield.defaultvalue} onChange={v => setTableField({ ...tablefield, defaultvalue: v.target.value })} />
                                                            <Input radius="lg" size="xs" disabled={tablefield.type == 'boolean'} placeholder='Notes' value={tablefield.notes} onChange={v => setTableField({ ...tablefield, notes: v.target.value })} />
                                                        </div>
                                                    </div>
                                                </div>


                                                <div className="my-3"></div>
                                                <Divider />
                                                <div className="my-3"></div>


                                                <DndContext
                                                    sensors={sensors}
                                                    collisionDetection={rectIntersection}
                                                    onDragStart={handleDragStart}
                                                    onDragEnd={handleDragEnd}
                                                >
                                                    <SortableContext
                                                        items={table.fields.map((f: FieldDrawflow, i: number) => `${table.index}-${i}`)}
                                                        strategy={verticalListSortingStrategy}
                                                    >
                                                        {table.fields.map((field: FieldDrawflow, fieldindex: number) =>
                                                            <DataField
                                                                key={`${table.index}-${fieldindex}`}
                                                                dragId={`${table.index}-${fieldindex}`}
                                                                isTimestamp={field.type == "Timestamp"}
                                                                field={field}
                                                                dragOverlay={null}
                                                                fieldindex={fieldindex}
                                                                table={table}
                                                                selectedFieldsSet={selectedFieldsSet}
                                                                onSelectedField={onSelectedField}
                                                                onEditField={() => onEditField({ ...field, index: fieldindex, tableindex: table.index })}
                                                                onRemoveField={onRemoveField}
                                                            />
                                                        )}
                                                    </SortableContext>
                                                    <DragOverlay>
                                                        {dragId ?
                                                            <DataField
                                                                dragOverlay={dragId != null}
                                                                dragId={dragId}
                                                                isTimestamp={true}
                                                                field={props.tables[dragId.split("-")[0]].fields[dragId.split("-")[1]]}
                                                                fieldindex={dragId.split("-")[1]}
                                                                table={table}
                                                                selectedFieldsSet={new Set()}
                                                                onSelectedField={() => null}
                                                                onEditField={() => null}
                                                                onRemoveField={() => null}
                                                            />
                                                            : null
                                                        }
                                                    </DragOverlay>
                                                </DndContext>

                                                {table.timestamp ? ["createdAt", "updatedAt"].map((name, i) =>
                                                    <DataField
                                                        key={table.name + "timestamp" + i}
                                                        field={{ name: name, type: "DateAndTime", foreignkey: "", primary: false, max: "", min: "", autoincrement: false } as FieldDrawflow}
                                                        isTimestamp={true}
                                                        dragId={null}
                                                        dragOverlay={null}
                                                        fieldindex={-1}
                                                        selectedFieldsSet={new Set()}
                                                        table={table}
                                                        onSelectedField={() => null}
                                                        onEditField={() => null}
                                                        onRemoveField={() => null}
                                                    />
                                                ) : null}
                                            </Accordion.Panel>
                                        </Accordion.Item>
                                    )}
                                </Accordion>

                                <Accordion chevronPosition="left" variant="contained" radius="md" defaultValue="">
                                    {props.tablegroups.map((group, groupIndex) =>
                                        <Accordion.Item key={group.name} value={group.name}>
                                            <Accordion.Control>
                                                <div className='grid grid-cols-2'>
                                                    <div className='w-full flex items-center gap-2'>
                                                        <Badge radius={"sm"} color={group.color || "#0b3f54"} size='md'>{group.values.length.toString()}</Badge>
                                                        <Group />
                                                        {group.name}
                                                    </div>
                                                    <div className='w-full gap-2 flex justify-end items-center'>

                                                        <Tooltip label={`Edit Table Group`}>
                                                            <div className={`border border-gray-500 rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => setTableGroupEdit(group)} >
                                                                <Edit2 size={14} />
                                                            </div>
                                                        </Tooltip>

                                                        <Tooltip label={`Remove ${group.name}`}>
                                                            <div className={`border border-gray-500 rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => onRemoveTableGroup(group)} >
                                                                <Trash2 size={14} />
                                                            </div>
                                                        </Tooltip>
                                                    </div>
                                                </div>
                                            </Accordion.Control>
                                            <Accordion.Panel>
                                                <div className="flex gap-2 items-center">
                                                    <div className="flex flex-col gap-2 w-full">
                                                        <div className="flex gap-2  items-center">
                                                            <Select placeholder="Select Table to Include" value={tableGroupValueName} onChange={(tableName) => setTableGroupValueName(tableName)} data={tableNotInGroups} />
                                                            <ActionIcon onClick={() => onAddTableGroupValue(tableGroupValueName, groupIndex)} variant='filled' color='#104e64'><Plus /></ActionIcon>
                                                        </div>
                                                    </div>
                                                </div>


                                                <div className="my-3"></div>
                                                <Divider />
                                                <div className="my-3"></div>

                                                {group.values.map((value, valueindex: number) =>
                                                    <div className="flex gap-2 items-center p-2 bg-slate-100 border-slate-50 border-2 rounded-md">
                                                        <p className='w-full text-xs flex gap-2 items-center'>
                                                            <Table size={13} />
                                                            {value}
                                                        </p>


                                                        <Tooltip label="Remove Table Entry">
                                                            <ActionIcon onClick={() => onRemoveTableGroupValue(groupIndex, valueindex)} size="xs" variant='outline' color='gray'>
                                                                <Trash2 size={12} />
                                                            </ActionIcon>
                                                        </Tooltip>
                                                    </div>
                                                )}


                                            </Accordion.Panel>
                                        </Accordion.Item>
                                    )}
                                </Accordion>
                            </div>




                        </div>
                    </Tabs.Panel>

                    <Tabs.Panel value="enums">
                        <div className='flex flex-col py-2 gap-3 h-[90vh]'>

                            {/* Search */}
                            <Input.Wrapper className='tour-search-enums' label="">
                                <Input placeholder='Search for Enums...' maxLength={100} leftSection={<SearchIcon />} radius={"md"} type='search' value={searchEnums} onChange={e => setSearchEnums(e.target.value)} />
                            </Input.Wrapper>



                            {/* Tables */}
                            <div className='tour-enums flex flex-col gap-2 overflow-y-scroll min-h-4/5 bg-slate-50 p-2 rounded-2xl border-slate-100'>
                                <Accordion chevronPosition="left" variant="contained" radius="md" defaultValue="">
                                    {filteredEnums.map((_enum, _enumIndex) =>
                                        <Accordion.Item key={_enum.name} value={_enum.name}>
                                            <Accordion.Control>
                                                <div className='grid grid-cols-2'>
                                                    <div className='w-full flex items-center gap-2'>
                                                        <Badge color="#0b3f54" size='md'>{_enum.values.length.toString()}</Badge>
                                                        {_enum.name}
                                                    </div>
                                                    <div className='w-full gap-2 flex justify-end items-center'>

                                                        <Tooltip label={`Rename Enum`}>
                                                            <div className={`border border-gray-500 rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => onRenameEnum(_enum.index)} >
                                                                <Edit2 size={14} />
                                                            </div>
                                                        </Tooltip>

                                                        <Tooltip label={`Remove ${_enum.name}`}>
                                                            <div className={`border border-gray-500 rounded-full p-1 shadow-2xs shadow-gray-400 hover:shadow-md duration-500`} onClick={() => onRemoveEnum(_enum)} >
                                                                <Trash2 size={14} />
                                                            </div>
                                                        </Tooltip>
                                                    </div>
                                                </div>
                                            </Accordion.Control>
                                            <Accordion.Panel>

                                                <div className="flex gap-2 items-center">
                                                    <div className="flex flex-col gap-2 w-full">
                                                        <div className="flex gap-2  items-center">
                                                            <Input style={{ width: "100%" }} error={invalidName(enumValueName)} onKeyDown={(e) => { if (e.key === 'Enter') onAddEnumValue(enumValueName, _enumIndex) }} id={'enuminput-' + _enumIndex} placeholder='Enum Value' value={enumValueName} onChange={e => setEnumValueName(e.target.value)} />
                                                            <ActionIcon onClick={() => onAddEnumValue(enumValueName, _enumIndex)} variant='filled' color='#104e64'><Plus /></ActionIcon>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="my-3"></div>
                                                <Divider />
                                                <div className="my-3"></div>

                                                {_enum.values.map((value, index: number) =>
                                                    <EnumField
                                                        enum={_enum}
                                                        enumIndex={_enumIndex}
                                                        value={value}
                                                        valueIndex={index}
                                                        onEditValue={(enumIndex, valueIndex) => onEditEnumValue(enumIndex, valueIndex)}
                                                        onRemoveValue={(enumIndex, valueIndex) => onRemoveEnumValue(enumIndex, valueIndex)}
                                                    />
                                                )}
                                            </Accordion.Panel>
                                        </Accordion.Item>
                                    )}
                                </Accordion>
                            </div>
                        </div>
                    </Tabs.Panel>

                    <Tabs.Panel value="dbml">
                        <div className='w-full h-[80vh]'>
                            <div className="relative h-full overflow-hidden w-full">
                                <pre
                                    ref={refCodeEditor}
                                    aria-hidden="true"
                                    className="bg-gray-200 rounded-md absolute inset-0 m-0 py-4 px-16 overflow-hidden pointer-events-none whitespace-pre font-mono text-[13px] leading-[1.6] text-cyan-900"
                                >
                                    <code dangerouslySetInnerHTML={{ __html: dbmlCode }} />
                                </pre>

                                <textarea
                                    ref={refTextArea}
                                    value={dbml}
                                    onChange={e => setDBML(e.target.value)}
                                    onBlur={() => null}
                                    onKeyDown={e => {
                                        if (e.key !== 'Tab') return;

                                        e.preventDefault();

                                        const textarea = e.currentTarget;
                                        const start = textarea.selectionStart;
                                        const end = textarea.selectionEnd;
                                        const indent = '  '; // or '\t'

                                        const nextValue =
                                            dbml.slice(0, start) + indent + dbml.slice(end);

                                        setDBML(nextValue);

                                        // When you update React state (setDBML), 
                                        // the DOM updates asynchronously.
                                        // Without moving selectionStart and selectionEnd after
                                        // the render—requestAnimationFrame is a clean way to do
                                        // that—the caret snaps back to the end or old position.
                                        requestAnimationFrame(() => {
                                            textarea.selectionStart = textarea.selectionEnd = start + indent.length;
                                        });
                                    }}
                                    onScroll={onCodeEditScroll}
                                    spellCheck={false}
                                    autoCapitalize="off"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    className="absolute rounded-md inset-0 w-full h-full m-0 py-4 px-16 resize-none bg-transparent text-transparent caret-sky-900 outline-none overflow-auto whitespace-pre font-mono text-[13px] leading-[1.6] selection:bg-sky-900/30 selection:text-transparent"
                                >
                                </textarea>

                                <div ref={refLineNumber} className='bg-gray-300 overflow-hidden border-e-gray-100 border-2 rounded-s-md text-teal-950 absolute w-12 h-full m-0 py-4 px-2 flex flex-col items-centers text-[13px] leading-[1.6]'>
                                    {Array.from({ length: linesOfCode }).map((_, linenumber) =>
                                        <span key={linenumber + "code"} className='text-end font-bold'>
                                            {linenumber + 1}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </Tabs.Panel>

                </Tabs>


            </Drawer>

            {/* Modals */}
            <ModalFieldEdit
                foreignKeyOptions={foreignKeyOptions}
                onClose={() => setEditField(null)}
                opened={editField != null}
                editField={editField}
                onTableUpdated={props.onTableUpdated}
                tables={props.tables}
            />

            <ModalTableForeignKeySelector
                opened={tableListOfForeignKeys.length > 0}
                onClose={() => setForeignKeyOptions([])}
                tablefield={tablefield}
                tableListOfForeignKeys={tableListOfForeignKeys}
                onUpdateTableFieldWithForeignKey={(foreignkeySelected: string) => setTableField({ ...tablefield, foreignkey: foreignkeySelected })}
            />

            <ModalTableGroupEdit
                opened={tableGroupEdit != null}
                editTableGroup={tableGroupEdit}
                onTableGroupUpdated={props.onTableGroupUpdated}
                existingGroups={props.tablegroups}
                onClose={() => setTableGroupEdit(null)}
            />
        </aside>

    );
}

export default SideBar;
