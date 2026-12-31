import { useState } from 'react';
import { EditIcon, } from 'lucide-react';
import { Button, Select, Modal, } from '@mantine/core';
import type { FieldDrawflow } from '../helpers/types';


interface IModalActions {
    opened: boolean,
    onClose: () => void,
    tablefield: FieldDrawflow,
    tableListOfForeignKeys: { label: string, value: string }[],
    onUpdateTableFieldWithForeignKey: (fKey: string) => void
}

const ModalTableForeignKeySelector = (props: IModalActions) => {

    const [foreignkeySelected, setForeignkeySelected] = useState("")

    if (!props.opened) return null;

    return (
        <Modal opened={props.opened} onClose={props.onClose} title="Edit Field">
            <div className="flex flex-col gap-3">
                <Select
                    placeholder="Foreign Key to Table"
                    label="Foreign Key"
                    description="Select the table to connect to"
                    value={foreignkeySelected}
                    onChange={(key) => setForeignkeySelected(key)}
                    data={props.tableListOfForeignKeys}
                />
                <Button variant="filled" color="teal" leftSection={<EditIcon />} onClick={() => { props.onUpdateTableFieldWithForeignKey(foreignkeySelected); props.onClose(); }}>Set Foreign Key</Button>
            </div>
        </Modal>
    );
}

export default ModalTableForeignKeySelector;
