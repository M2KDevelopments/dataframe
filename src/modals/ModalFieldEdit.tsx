import { useCallback, useEffect, useState } from 'react';
import { MdCheck, MdWarning } from 'react-icons/md';
import { EditIcon, } from 'lucide-react';
import { Button, Input, Select, NumberInput, Modal, Switch, Alert, } from '@mantine/core';
import FIELD_TYPES from '../assets/datatypes.json';
import { notifications } from '@mantine/notifications';
import type { FieldDrawflow, TableDrawflow } from '../helpers/types';

interface IModalActions {
    opened: boolean,
    onClose: () => void,
    editField?: FieldDrawflow,
    tables: TableDrawflow[],
    onTableUpdated: (tables: TableDrawflow[]) => void,
    foreignKeyOptions: { label: string, value: string }[]
}

const ModalFieldEdit = (props: IModalActions) => {

    const [editField, setEditField] = useState<FieldDrawflow | null>(null);

    useEffect(() => {

        setEditField(props.editField);
    }, [props.editField])

    function invalidName(name: string) {
        if (name.includes(" ")) return true;
        if (!name || !name.trim()) return false;
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == name[0].toLowerCase())) {
            return true;
        }
        return false;
    }


    const onEditField = useCallback(() => {
        const tableIndex = editField.tableindex;
        const field = props.tables[editField.tableindex].fields[editField.index];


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

        // check for primary keys
        if (editField.primarykey && props.tables[tableIndex].fields.some((f, i) => f.primarykey && i != editField.index)) {
            return notifications.show({
                title: "Primary Key already exists",
                message: "There is a primary key already in this table",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }
        // check for foreign keys
        if (editField.foreignkey && props.tables[tableIndex].fields.some((f, i) => f.foreignkey && i != editField.index)) {
            return notifications.show({
                title: "Foreign Key already exists",
                message: "There is a primary key already in this table",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (editField.primarykey && editField.foreignkey) {
            return notifications.show({
                title: "Primary and Foreign Key",
                message: `Primary key and foreign key were set to the same field`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            });
        }

        // check if it already exists
        if (props.tables[tableIndex].fields.some((f, i) => f.name == field.name && i != editField.index)) {
            return notifications.show({
                title: "Field already exists",
                message: `${field.name} already exists in the ${props.tables[tableIndex].name} Table`,
                color: "orange", position: "top-right",
                icon: <MdWarning />
            });
        }

        // Check min and max are avlue
        if (field.min != '' && field.max != '') {
            if (isNaN(Number(field.min))) {
                return notifications.show({
                    title: "Invalid min value",
                    message: `${field.name}'s max value should be a number`,
                    color: "orange", position: "top-right",
                    icon: <MdWarning />
                });
            }

            if (isNaN(Number(field.max))) {
                return notifications.show({
                    title: "Invalid max value",
                    message: `${field.name}'s max value should be a number`,
                    color: "orange", position: "top-right",
                    icon: <MdWarning />
                });
            }
            const max = parseFloat(String(field.max));
            const min = parseFloat(String(field.min))
            if (max <= min) {
                return notifications.show({
                    title: "Invalid max and min values",
                    message: `${field.name}'s max value should be greater than the min value`,
                    color: "orange", position: "top-right",
                    icon: <MdWarning />
                });
            }
        }

        //disabled primary key
        if (props.tables[editField.tableindex].fields[editField.index].primarykey && !editField.primarykey) {
            for (const i in props.tables) {
                for (const j in props.tables[i].fields) {
                    if (props.tables[i].fields[j].foreignkey == props.tables[editField.tableindex].name) {
                        props.tables[i].fields[j].foreignkey = '';
                    }
                }
            }
        }

        props.tables[editField.tableindex].fields[editField.index] = {
            name: editField.name,
            type: editField.type,
            unique: editField.unique,
            primarykey: editField.primarykey,
            autoincrement: editField.autoincrement,
            foreignkey: editField.foreignkey,
            min: editField.min,
            max: editField.max,
            defaultvalue: editField.defaultvalue,
            is_index: editField.is_index,
            notes: editField.notes,
            not_null: editField.not_null
        }
        props.onTableUpdated([...props.tables])

        notifications.show({
            title: "Field Updated",
            message: `${editField.name} was updated successfully`,
            color: "green", position: "top-right",
            icon: <MdCheck />
        })

        props.onClose();
    }, [props.tables, editField])


    if (!props.opened || !editField) return null;


    return (
        <Modal opened={props.opened} onClose={props.onClose} title="Edit Field">
            <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                    <Input.Wrapper label="Field Name">
                        <Input error={invalidName(editField.name)} placeholder='Field Name' value={editField.name} onChange={e => setEditField({ ...editField, name: e.target.value })} />
                    </Input.Wrapper>
                    <Select placeholder="Data Type" label="Data Type" value={editField.type} onChange={(fieldtype) => setEditField({ ...editField, type: fieldtype })} data={FIELD_TYPES} />
                </div>

                <div className="flex gap-2 my-2">
                    <NumberInput allowDecimal={editField.type == 'float'} label="Min" disabled={editField.type == 'boolean'} placeholder='Min' value={editField.min} onChange={v => setEditField({ ...editField, min: v })} />
                    <NumberInput allowDecimal={editField.type == 'float'} label="Max" disabled={editField.type == 'boolean'} placeholder='Max' value={editField.max} onChange={v => setEditField({ ...editField, max: v })} />
                </div>


                <div className="grid grid-cols-2 gap-4 my-2">
                    <Switch
                        disabled={editField.type == 'boolean'}
                        checked={editField.primarykey}
                        onChange={(event) => setEditField({ ...editField, primarykey: event.currentTarget.checked })}
                        color="orange"
                        label="Primary Key"
                        size="sm"
                    />
                    <Switch
                        disabled={editField.type == 'boolean'}
                        checked={editField.unique}
                        onChange={(event) => setEditField({ ...editField, unique: event.currentTarget.checked })}
                        color="grape"
                        label="Unique"
                        size="sm"
                    />
                    <Switch
                        disabled={editField.type == 'boolean'}
                        checked={editField.autoincrement}
                        onChange={(event) => setEditField({ ...editField, autoincrement: event.currentTarget.checked })}
                        color="pink"
                        label="Auto Increment"
                        size="sm"
                    />

                    <Switch
                        disabled={editField.type == 'boolean'}
                        checked={editField.not_null}
                        onChange={(event) => setEditField({ ...editField, not_null: event.currentTarget.checked })}
                        color="red"
                        label="Not Null"
                        size="sm"
                    />

                    <Switch
                        disabled={editField.type == 'boolean'}
                        checked={editField.is_index}
                        onChange={(event) => setEditField({ ...editField, is_index: event.currentTarget.checked })}
                        color="darkgreen"
                        label="Is Index"
                        size="sm"
                    />
                </div>

                <div className="flex gap-2">
                    <Input.Wrapper label="Default Value">
                        <Input placeholder='Default Value' value={editField.defaultvalue} onChange={e => setEditField({ ...editField, defaultvalue: e.target.value })} />
                    </Input.Wrapper>

                    <Input.Wrapper label="Notes">
                        <Input placeholder='Notes' value={editField.notes} onChange={e => setEditField({ ...editField, notes: e.target.value })} />
                    </Input.Wrapper>
                </div>

                <Select
                    placeholder="Foreign Key to Table"
                    label="Foreign Key"
                    description="Select the table to connect to"
                    value={editField.foreignkey}
                    onChange={(key) => setEditField({ ...editField, foreignkey: key })}
                    data={props.foreignKeyOptions}
                />

                {props.tables[editField.tableindex].fields[editField.index].primarykey && !editField.primarykey ?
                    <Alert variant="light" color="orange" title="Disabling Primary Key" icon={<MdWarning />}>
                        Disabling the primary key will disconnect all the tables connected to this field
                    </Alert>
                    : null}

                <Button variant="filled" color="#104e64" leftSection={<EditIcon />} onClick={onEditField}>Update Field</Button>

            </div>
        </Modal>
    );
}

export default ModalFieldEdit;
