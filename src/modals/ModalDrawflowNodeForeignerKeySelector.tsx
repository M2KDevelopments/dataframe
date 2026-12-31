import { Button, Modal, Select } from '@mantine/core';
import { EditIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { MdCheck } from 'react-icons/md';
import { notifications } from '@mantine/notifications';
import type { NodeTableToConnect, TableDrawflow } from '../helpers/types';

interface IModalActions {
    opened: boolean,
    onClose: () => void,
    tables: TableDrawflow[],
    selectedTable: NodeTableToConnect,
    onTableUpdated: (tables: TableDrawflow[]) => void,
}


const ModalDrawflowNodeForeignerKeySelector = (props: IModalActions) => {
    const [foreignkeySelected, setForeignkeySelected] = useState("");

    const onEdit = useCallback(() => {
        if (foreignkeySelected) {
            const { tableIndex, tableToConnect: tablename } = props.selectedTable;
            const fields = props.tables[tableIndex].fields
            const fieldIndex = fields.findIndex(f => f.name == foreignkeySelected);
            props.tables[tableIndex].fields[fieldIndex].foreignkey = tablename;
        }
        props.onTableUpdated([...props.tables])
        if (foreignkeySelected) {
            notifications.show({
                title: "Tables connected",
                message: `Connected tables succesfully`,
                color: "green", position: "top-right",
                icon: <MdCheck />
            });
        }
        setForeignkeySelected("");
        props.onClose();
    }, props.tables)

    if (!props.opened) return null;

    return (
        <Modal opened={props.opened} onClose={props.onClose} title="Choose Field to Connect to Table">
            <div className="flex flex-col gap-3">
                <Select
                    placeholder="Foreign Key to Table"
                    label="Foreign Key"
                    description="Select the table to connect to"
                    value={foreignkeySelected}
                    onChange={(key) => setForeignkeySelected(key)}
                    data={props.selectedTable.fields.map(f => f.name)}
                />
                <Button variant="filled" color="teal" leftSection={<EditIcon />} onClick={onEdit}>Set Foreign Key</Button>
            </div>
        </Modal>
    );
}

export default ModalDrawflowNodeForeignerKeySelector;
