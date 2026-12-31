import { MdCheck, MdWarning } from 'react-icons/md';
import { ArrowDown01, Clock, ClockAlertIcon, ClockArrowUp, Edit2, KeyRound, Plus, SearchIcon, Sparkle, Table, Trash2 } from 'lucide-react';
import { Drawer, Button, ActionIcon, Input, Accordion, Tooltip, Select, NumberInput, Divider, Badge } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useCallback, useMemo, useState } from 'react';
import FIELD_TYPES from '../assets/datatypes.json';
import DataField from './DataField';


// Drag and Drop Dnd Kit
import { DndContext, DragOverlay, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import { verticalListSortingStrategy } from '@dnd-kit/sortable';
import { PointerSensor, KeyboardSensor, useSensor, useSensors, rectIntersection } from '@dnd-kit/core';
import ModalFieldEdit from '../modals/ModalFieldEdit';
import ModalTableForeignKeySelector from '../modals/ModalTableForeignKeySelector';
import type { FieldDrawflow } from '../helpers/types';



interface ISideBarActions {
    openSideBar: boolean,
    closeSideBar: () => void,
    tables: any[],
    onTableCreated: (newTableCreated: any) => void,
    onTableUpdated: (tables: any[]) => void,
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
}

const SideBar = (props: ISideBarActions) => {

    const [search, setSearch] = useState('');
    const [tablename, setTablename] = useState('')
    const [tablefield, setTableField] = useState<FieldDrawflow>(DEFAULT_FIELD)
    const [editField, setEditField] = useState(null);
    const [tableListOfForeignKeys, setForeignKeyOptions] = useState<{ label: string, value: string }[]>([]);
    const [selectedFieldsSet, setSelectedFieldsSet] = useState(new Set<string>());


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
        .filter((table) => !search.trim() || table.name.toLowerCase().includes(search.toLowerCase())),
        [props.tables, search])

    // Get Foreign Option when edting a field for a table
    const foreignKeyOptions = useMemo(() => !editField ? [] : [
        { label: "<NONE>", value: "" },
        ...props.tables
            .filter((t, i) => i != editField.tableindex && t.fields.some(f => f.primarykey && f.type == editField.type))
            .map(t => ({ label: t.name, value: t.name }))
    ], [editField, props.tables]);


    const invalidName = useCallback((name: string) => {
        if (name.includes(" ")) return true;
        if (!name || !name.trim()) return false;
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == name[0].toLowerCase())) {
            return true;
        }
        return false;
    }, []);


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
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == name[0].toLowerCase())) {
            return notifications.show({
                title: "Invalid Table Name",
                message: "Please enter a valid table name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (props.tables.some(t => t.name == name)) return;

        const table = { x: 90, y: 90, opened: true, name, timestamp: false, fields: [] }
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
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == field.name[0].toLowerCase())) {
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
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == name[0].toLowerCase())) {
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

        props.tables[index].name = name;
        props.onTableUpdated([...props.tables]);
    }, [props.tables]);


    const onRemoveTable = useCallback(async (table: any) => {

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

    }, [props.tables]);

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



    return (
        <aside>
            <Drawer opened={props.openSideBar} onClose={props.closeSideBar} title={
                <div className='tour-create-table grid grid-cols-2'>
                    {/* Adding Table */}
                    <Input error={invalidName(tablename)} id="tablefield" placeholder='Table Name' leftSection={<Table />} maxLength={100} value={tablename} onKeyDown={(e) => { if (e.key === 'Enter') onAddTable(tablename) }} onChange={e => setTablename(e.target.value)} />
                    <Button variant='filled' color='#104e64' leftSection={<Plus />} onClick={() => onAddTable(tablename)}>Add Table</Button>
                </div>
            }>
                <div className='flex flex-col gap-3 h-[90vh]'>


                    {/* Search */}
                    <Input.Wrapper className='tour-search-table' label="Search">
                        <Input placeholder='Search for Tables...' maxLength={100} leftSection={<SearchIcon />} radius={"md"} type='search' value={search} onChange={e => setSearch(e.target.value)} />
                    </Input.Wrapper>

                    {/* Multiple Select Options */}
                    {selectedFieldsSet.size > 0 ? <div className='flex gap-3'>
                        <Button variant='outline' color="dark" size="xs" radius="lg" onClick={() => setSelectedFieldsSet(new Set())}>Clear All</Button>
                        <Button variant='filled' color="dark" size="xs" radius="lg" leftSection={<Trash2 size={12} />} onClick={onRemoveMultipleFields}>Remove All</Button>
                    </div> : null}

                    {/* Tables */}
                    <div className='tour-tables flex flex-col gap-2 overflow-y-scroll min-h-4/5 bg-slate-50 p-2 rounded-2xl border-slate-100'>
                        <Accordion chevronPosition="left" variant="contained" radius="md" defaultValue="">
                            {filteredTables.map((table) =>
                                <Accordion.Item key={table.name} value={table.name}>
                                    <Accordion.Control>
                                        <div className='grid grid-cols-2'>
                                            <div className='w-full flex items-center gap-2'>
                                                <Badge color="teal" size='xs'>{table.fields.length.toString()}</Badge>
                                                {table.name}
                                            </div>
                                            <div className='w-full gap-2 flex justify-center items-center'>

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
                                                    <Input error={invalidName(tablefield.name)} onKeyDown={(e) => { if (e.key === 'Enter') onAddField(table.index, tablefield) }} id={'fieldinput-' + table.index} placeholder='Field Name' value={tablefield.name} onChange={e => setTableField({ ...tablefield, name: e.target.value })} />
                                                    <Select placeholder="Data Type" value={tablefield.type} onChange={(fieldtype) => setTableField({ ...tablefield, type: fieldtype })} data={FIELD_TYPES} />
                                                    <ActionIcon onClick={() => onAddField(table.index, tablefield)} variant='filled' color='#104e64'><Plus /></ActionIcon>
                                                </div>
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
                                                            <ArrowDown01 size={12} />
                                                        </ActionIcon>
                                                    </Tooltip>
                                                    <NumberInput allowDecimal={tablefield.type == 'float'} radius="lg" size="xs" disabled={tablefield.type == 'boolean'} placeholder='Min' value={tablefield.min} onChange={v => setTableField({ ...tablefield, min: v.toString() })} />
                                                    <NumberInput allowDecimal={tablefield.type == 'float'} radius="lg" size="xs" disabled={tablefield.type == 'boolean'} placeholder='Max' value={tablefield.max} onChange={v => setTableField({ ...tablefield, max: v.toString() })} />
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
                                                items={table.fields.map((f: any, i: number) => `${table.index}-${i}`)}
                                                strategy={verticalListSortingStrategy}
                                            >
                                                {table.fields.map((field: any, fieldindex: number) =>
                                                    <DataField
                                                        key={`${table.index}-${fieldindex}`}
                                                        dragId={`${table.index}-${fieldindex}`}
                                                        isTimestamp={true}
                                                        field={field}
                                                        dragOverlay={null}
                                                        fieldindex={fieldindex}
                                                        table={table}
                                                        selectedFieldsSet={selectedFieldsSet}
                                                        onSelectedField={onSelectedField}
                                                        onEditField={() => setEditField({ ...field, index: fieldindex, tableindex: table.index })}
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
                                                field={{ name: name, type: "DateAndTime", foreignkey: "", primary: false, max: "", min: "", autoincrement: false }}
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
                    </div>


                </div>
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
        </aside>

    );
}

export default SideBar;
