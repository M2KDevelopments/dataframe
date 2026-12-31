import { useState } from "react"
import { parseDBML } from "../helpers/dbml";
import { calculateCordinateForTables } from "../helpers/sortingtables";

export default function useDBML() {

    const [dbml, setDBML] = useState("");
    const DBMLInput = () =>
        <div className="relative flex-1 h-full overflow-hidden w-full">
            <pre
                id="highlighting"
                aria-hidden="true"
                className="absolute inset-0 m-0 p-4 overflow-hidden pointer-events-none whitespace-pre font-mono text-[13px] leading-[1.6] text-slate-200"
            >
                <code dangerouslySetInnerHTML={{ __html: dbml }} />
            </pre>

            <textarea id="editing"
                value={dbml}
                onChange={e => setDBML(e.target.value)}
                onBlur={() => null}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className="w-full h-full"
            >
            </textarea>
        </div>


    return {
        DBMLInput,
        dbml: parseDBML(dbml),
        getTableCoordinates: calculateCordinateForTables
    }


}