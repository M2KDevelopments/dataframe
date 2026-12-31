import { Edit2, Trash2 } from 'lucide-react';
import { ActionIcon, Input, Tooltip, } from '@mantine/core';
import type { IEnum } from '../helpers/types';

interface EnumFieldProps {
    enum: IEnum,
    enumIndex: number,
    valueIndex: number,
    value: string,
    onEditValue: (enumIndex: number, valueIndex: number) => void,
    onRemoveValue: (enumIndex: number, valueIndex: number) => void,
}
function EnumField(props: EnumFieldProps) {

    return (
        <div className="flex gap-2 items-center bg-gray-50 p-2 border-2 border-gray-200 rounded-xl">
            <div className="flex flex-col gap-2 w-full">
                <div className="flex gap-2 items-center">
                    <p className='w-full text-xs'>{props.value}</p>
                    <Tooltip label="Edit value">
                        <ActionIcon onClick={() => props.onEditValue(props.enumIndex, props.valueIndex)} size="xs" variant='outline' color='gray'>
                            <Edit2 size={12} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Remove value">
                        <ActionIcon onClick={() => props.onRemoveValue(props.enumIndex, props.valueIndex)} size="xs" variant='outline' color='gray'>
                            <Trash2 size={12} />
                        </ActionIcon>
                    </Tooltip>
                </div>
            </div>
        </div >
    )
}

export default EnumField