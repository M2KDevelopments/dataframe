import { useCallback, useEffect, useState } from 'react';
import { MdCheck, MdWarning } from 'react-icons/md';
import { EditIcon, } from 'lucide-react';
import { Button, ColorInput, Input, Modal, } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { TableGroup } from '../helpers/types';

interface IModalActions {
    opened: boolean,
    onClose: () => void,

    editTableGroup: TableGroup,
    existingGroups: TableGroup[],
    onTableGroupUpdated: (tables: TableGroup[]) => void,
}

const ModalTableGroupEdit = (props: IModalActions) => {


    const [name, setName] = useState("");
    const [color, setColor] = useState("");
    const [editTableGroup, setEditTableGroup] = useState<TableGroup | null>(null);


    useEffect(() => {
        if (props.editTableGroup) {
            setEditTableGroup(props.editTableGroup)
            setName(props.editTableGroup.name);
            setColor(props.editTableGroup.color || "");
        }
    }, [props.editTableGroup])

    function invalidName(name: string) {
        if (name.includes(" ")) return true;
        if (!name || !name.trim()) return false;
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == name[0].toLowerCase())) {
            return true;
        }
        return false;
    }


    const onUpdate = useCallback((name: string) => {


        if (!name) return;

        // validate name
        if (!'qwertyuiopasdfghjklzxcvbnm_'.split("").some(char => char == name[0].toLowerCase())) {
            return notifications.show({
                title: "Invalid Field Name",
                message: "Please enter a valid field name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        if (name.includes(" ")) {
            return notifications.show({
                title: "Invalid Field Name",
                message: "No whitesplaces in field name",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }

        const tableGroupIndex = props.existingGroups.findIndex(g => g.name == props.editTableGroup.name);

        if (props.existingGroups.some((t, i) => t.name == name && i != tableGroupIndex)) {
            return notifications.show({
                title: "Exists Already",
                message: "This table group name already exists",
                color: "orange", position: "top-right",
                icon: <MdWarning />
            })
        }


        if (tableGroupIndex != -1) {
            props.existingGroups[tableGroupIndex].name = name;
            props.existingGroups[tableGroupIndex].color = color;
            props.onTableGroupUpdated([...props.existingGroups])
        }

        notifications.show({
            title: "Field Updated",
            message: `${name} was added successfully`,
            color: "green", position: "top-right",
            icon: <MdCheck />
        })

        props.onClose();
    }, [props.existingGroups, props.editTableGroup])


    if (!props.opened || !editTableGroup) return null;


    return (
        <Modal opened={props.opened} onClose={props.onClose} title="Edit Table Group">
            <div className="flex flex-col gap-3">
                <Input.Wrapper label="Table Group Name">
                    <Input error={invalidName(name)} placeholder='Table Group Name' value={name} onChange={e => setName(e.target.value)} />
                </Input.Wrapper>
                <Input.Wrapper label="Color">
                    <ColorInput value={color} onChange={(c) => setColor(c)} />
                </Input.Wrapper>
                <Button variant="filled" color="#104e64" leftSection={<EditIcon />} onClick={() => onUpdate(name)}>Update Table Group</Button>

            </div>
        </Modal>
    );
}

export default ModalTableGroupEdit;
