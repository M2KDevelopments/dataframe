import { useEffect, useState } from 'react';

// Components
import NavBar from './components/NavBar'
import tourguide from './assets/tour.json';

// UI Library
import swal from 'sweetalert';
import { TourProvider, type StepType } from '@reactour/tour'
import { MdWarning } from 'react-icons/md';
import { MantineProvider, } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications, Notifications } from '@mantine/notifications';
import { CodeHighlightAdapterProvider, createShikiAdapter } from '@mantine/code-highlight';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/code-highlight/styles.css';
import '@mantine/dropzone/styles.css';

// Shiki requires async code to load the highlighter
// async function loadShiki() {
//   const { createHighlighter } = await import('shiki');
//   const shiki = await createHighlighter({
//     langs: ['json', 'sql', 'prisma', 'javascript'],
//     // You can load supported themes here
//     themes: [],
//   });

//   return shiki;
// }

// const shikiAdapter = createShikiAdapter(loadShiki);

// Drawflow Node Connector
import Drawflow from 'drawflow'
import 'drawflow/dist/drawflow.min.css';
import './drawflow.css';
import { getProject } from './helpers/memory';
import FirstTime from './components/FirstTime';
import Footer from './components/Footer';
import SideBar from './components/SideBar';
import ModalDrawflowNodeForeignerKeySelector from './modals/ModalDrawflowNodeForeignerKeySelector';
import type { IEnum, NodeTableToConnect, TableDrawflow, TableGroup } from './helpers/types';

function App() {

  // const { DBMLInput, dbml, getTableCoordinates } = useDBML();
  const [currentStep, setCurrentStep] = useState(0);
  const [projectName, setProjectName] = useState("DataFrame")
  const [opened, { open, close }] = useDisclosure(false);
  const [drawflowEditor, setDrawFlowEditor] = useState(null);

  // Tables and Fields
  const [tables, setTables] = useState<TableDrawflow[]>([]);
  const [enums, setEnums] = useState<IEnum[]>([]);
  const [tablegroups, setTableGroups] = useState<TableGroup[]>([])
  const [nodeForeignKeyEditDialgoue, setNodeForeignKeyEditDialogue] = useState<NodeTableToConnect | null>(null);


  useEffect(() => {
    // Load Drawflow
    if (!document.querySelector('.drawflow')) {
      var id = document.getElementById("drawflow");
      const editor = new Drawflow(id);

      editor.reroute = true;
      editor.start();

      setDrawFlowEditor(editor);

      /********************
       * Handle Node Events
       *
       *******************/
      let selectedTable = null;
      editor.on("nodeSelected", (id) => {
        const { data } = editor.getNodeFromId(id);
        selectedTable = data;
      })
      editor.on("nodeRemoved", async () => {
        if (selectedTable) {
          const result = await swal({
            title: "Remove Table",
            text: `Are you sure want to remove ${selectedTable.name}? This will remove all connections related to this table`,
            icon: "info",
            buttons: ['Cancel', 'Remove']
          })
          if (!result) setTables(prev => [...prev]);
          else setTables(prev => {
            // remove all foreign key connections
            for (const i in prev) {
              for (const j in prev[i].fields) {
                if (prev[i].fields[j].foreignkey == selectedTable.name) {
                  prev[i].fields[j].foreignkey = '';
                }
              }
            }
            return prev.filter(t => t.name != selectedTable.name)
          })
        }
      })

      editor.on("connectionCreated", (event) => {
        const { input_id, output_id } = event;
        const { data: primaryKeytable } = editor.getNodeFromId(output_id);
        const { data: foreignKeytable } = editor.getNodeFromId(input_id)
        // check if there is primary
        const primarykey = primaryKeytable.fields.find(f => f.primarykey)
        if (!primarykey) {
          notifications.show({
            title: "Primary Key does NOT Exist",
            message: `${primaryKeytable.name} does NOT have a primary key. Please create one`,
            color: "orange", position: "top-right",
            icon: <MdWarning />
          });
          return setTables(prev => [...prev])
        }

        // if the tables are already connected leave it alone
        if (foreignKeytable.fields.some(f => f.foreignkey == primaryKeytable.name)) return;

        // check if there is primary
        if (!foreignKeytable.fields.some(f => f.type == primarykey.type && !f.primarykey)) {
          notifications.show({
            title: "Foreign Key Issue",
            message: `Could not find a field with the same data type as ${primarykey.name}`,
            color: "orange", position: "top-right",
            icon: <MdWarning />
          });
          return setTables(prev => [...prev])
        }


        setNodeForeignKeyEditDialogue({
          tableIndex: foreignKeytable.index,
          tableToConnect: primaryKeytable.name,
          fields: foreignKeytable.fields.filter(f => f.type == primarykey.type && !f.primarykey)
        })

      })

      editor.on("connectionRemoved", (event) => {

        const { input_id } = event;
        const { data: table } = editor.getNodeFromId(input_id)
        for (const i in table.fields) {
          if (table.fields[i].foreignkey) {
            table.fields[i].foreignkey = "";
            break;
          }
        }
        setTables(prev => {
          const data = { ...table };
          delete data["index"];
          prev[table.index] = data;
          return [...prev]
        })
      });
      editor.on("nodeMoved", (id) => {
        const { data: table, pos_x, pos_y } = editor.getNodeFromId(id);
        table.x = pos_x;
        table.y = pos_y;
        setTables(prev => {
          const data = { ...table };
          delete data["index"];
          prev[table.index] = data;
          return [...prev]
        })
      })

    }

    const data = getProject();
    setProjectName(data.name || "DataFrame")
    setTables(data.tables || []);

  }, [])

  // Redraw when table chhages
  useEffect(() => {
    if (drawflowEditor) {
      drawflowEditor.clear();
      const tableNameAndIdMap = new Map();
      const tableIdAndNameMap = new Map();
      for (const table of tables) {

        const inputs = 1;
        const outputs = 1;
        const posx = table.x || 90;
        const posy = table.y || 90;
        const className = table.name;
        const html = `
        <details id="table-${table.name}" ${table.opened ? "open" : ""} class="p-2 rounded-lg w-72 border border-gray-200">
          <summary class="cursor-pointer list-none">
            <div class="flex gap-2 items-center justify-between">
              <span class="font-bold text-md px-6">${table.name} (${table.fields.length})</span>
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
              </svg>
            </div>
          </summary>

          <div class="flex flex-col gap-3 mt-3">
            ${table.fields.map(field =>
          `<p class="text-sm">
            <span class="font-bold">${field.name}</span>
            <span class="font-thin text-xs">${field.type}</span>
            <span class="font-thin text-xs">${field.primarykey ? " PRIMARY KEY" : ""}</span>
            <span class="font-thin text-xs">${field.foreignkey ? " FOREIGN KEY" : ""}</span>
            <span class="font-thin text-xs">${field.unique ? " UNIQUE" : ""}</span>
            <span class="font-thin text-xs">${field.autoincrement ? " AUTOINCREMENT" : ""}</span>
          </p>
          <hr/>
        `
        ).join("\n")}
        ${table.timestamp ? `
            ${['createdAt', 'updatedAt'].map(name =>
          `<p class="text-sm">
              <span class="font-bold">${name}</span>
              <span class="font-thin text-xs">timestamp</span>
            </p>
            <hr/>
            `).join('\n')}
            `: ''}
          </div>
        </details>
      `;
        const id = drawflowEditor.addNode(table.name, inputs, outputs, posx, posy, className, table, html);
        tableNameAndIdMap.set(table.name, id);
        tableIdAndNameMap.set(id, table);
      }


      for (const index in tables) {
        const t = tables[index];
        t.index = index;
        for (const field of t.fields) {
          if (field.foreignkey) {
            const tablename = field.foreignkey;
            const outputNodeId = tableNameAndIdMap.get(tablename);
            const inputNodeId = tableNameAndIdMap.get(t.name);
            drawflowEditor.addConnection(outputNodeId, inputNodeId, 'output_1', 'input_1');
          }
        }
      }

      // add on open/close accordion
      for (const i in tables) {
        const details = document.getElementById(`table-${tables[i].name}`) as HTMLDialogElement;

        details.ontoggle = () => {
          if (tables[i].opened != details.open) {
            setTables(prev => { prev[i].opened = details.open; return [...prev] })
          }
        };

      }
    }
  }, [tables, drawflowEditor])

  const onTourStep = (number: number) => {
    const drawerIndex = tourguide.findIndex(t => t.selector == '.tour-schema');
    const navIndex = tourguide.findIndex(t => t.selector == '.tour-nav');
    if (number > drawerIndex && number < navIndex) {
      if (!opened) open();
    } else {
      if (opened) close();
    }
    setCurrentStep(number);
  }

  return (
    <TourProvider steps={tourguide as StepType[]} currentStep={currentStep} setCurrentStep={onTourStep} onClickMask={(c) => c.setIsOpen(false)} onClickClose={(c) => c.setIsOpen(false)}>
      <MantineProvider>
        {/* <CodeHighlightAdapterProvider adapter={shikiAdapter}> */}
        <Notifications />

        <div className='w-full h-full'>
          <NavBar projectName={projectName} setProjectName={setProjectName} openDrawer={open} tables={tables} setTables={setTables} />

          <SideBar
            openSideBar={opened}
            closeSideBar={close}
            tables={tables}
            enums={enums}
            tablegroups={tablegroups}
            onTableCreated={(table) => setTables(prev => [...prev, table].sort((a, b) => a.name.localeCompare(b.name)))}
            onTableUpdated={(tables) => setTables(tables)}
            onEnumCreated={(enums) => setEnums(prev => [...prev, enums])}
            onEnumUpdated={(enumlist) => setEnums(enumlist)}

            onTableGroupCreated={(tablegroup) => setTableGroups(prev => [...prev, tablegroup])}
            onTableGroupUpdated={(tablegroups) => setTableGroups(tablegroups)}


          />

          {/* Drawflow show tables */}
          <main className='w-screen h-screen fixed top-0 left-0'>
            <div id="drawflow" className='w-full h-full'></div>
          </main>

          {/* Modals */}
          {/* Select Table when choose foreign key for drawflow node connection */}
          <ModalDrawflowNodeForeignerKeySelector
            opened={nodeForeignKeyEditDialgoue != null}
            onClose={() => { setNodeForeignKeyEditDialogue(null); setTables(prev => [...prev]) }}
            onTableUpdated={(tablelist) => setTables(tablelist)}
            selectedTable={nodeForeignKeyEditDialgoue}
            tables={tables}
          />

          <FirstTime />

          <Footer
            onZoomOut={() => drawflowEditor?.zoom_out()}
            onZoomIn={() => drawflowEditor?.zoom_in()}
            onZoomReset={() => drawflowEditor?.zoom_reset()}
            onZoomRefresh={() => drawflowEditor?.zoom_refresh()}
          />

        </div >

        {/* </CodeHighlightAdapterProvider> */}
      </MantineProvider>
    </TourProvider>
  )
}

export default App
