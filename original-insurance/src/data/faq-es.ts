import { getPage, type FAQGroup } from './content';

const original = getPage('/es/preguntas').sections.map((s) => ({
  q: s.title,
  a: s.paragraphs.join(' '),
}));

export const spanishQuestions: FAQGroup[] = [
  {
    id: 'costos',
    heading: 'Costos y coberturas',
    items: [
      original[0],
      original[1],
      {
        q: '¿Cuánto cuesta el seguro de auto en Downey?',
        a: 'El precio depende del vehículo, las personas que lo manejan, el uso que le dan y las coberturas que elijan. Pida el costo por todo el plazo para poder comparar dos propuestas.',
      },
      {
        q: '¿Qué diferencia hay entre responsabilidad civil y cobertura amplia?',
        a: 'La responsabilidad civil cubre ciertos daños que usted cause a terceros. Si también quiere proteger su vehículo, pregunte por choque y otros daños, como robo. Revise cada cobertura y su deducible por separado.',
      },
      {
        q: '¿Qué significan los límites 30/60/15?',
        a: 'En una póliza de auto, esas cifras representan $30,000 por lesiones a una persona, $60,000 por lesiones en un accidente y $15,000 por daños a bienes de terceros. Son límites de responsabilidad civil.',
      },
      original[2],
    ],
  },
  {
    id: 'licencias',
    heading: 'Licencias y conductores',
    items: [
      {
        q: '¿Puedo cotizar si no tengo licencia de California?',
        a: 'Explique qué identificación tiene, quién es el dueño del vehículo y quién lo maneja. Las aseguradoras tienen requisitos distintos. Tener seguro no le da permiso para manejar.',
      },
      {
        q: '¿Aceptan licencias extranjeras?',
        a: 'Algunas compañías pueden considerar una licencia extranjera. Díganos qué país la emitió y si está vigente para consultar las opciones disponibles.',
      },
      {
        q: '¿Qué documentos conviene tener a la mano?',
        a: 'Tenga a la mano los datos del vehículo, la información de los conductores y su póliza actual, si la tiene. Llame antes de enviar documentos de identidad.',
      },
      {
        q: 'Soy dueño del auto, pero no lo manejo. ¿Qué hago?',
        a: 'Indique quién figura en el registro y quién maneja el vehículo habitualmente. Revisaremos cómo declarar a los conductores con cada aseguradora.',
      },
      original[3],
    ],
  },
  {
    id: 'sr22',
    heading: 'Formulario SR-22 y el DMV',
    items: [
      {
        q: '¿Qué es un SR-22?',
        a: 'Es una constancia de responsabilidad financiera que la aseguradora presenta ante el DMV cuando se requiere. Pregunte si la compañía ofrece este trámite antes de contratar.',
      },
      {
        q: '¿Cómo sé si necesito un SR-22?',
        a: 'Revise la notificación del DMV. Si tiene dudas, confirme directamente con el DMV qué requisitos corresponden a su caso.',
      },
      {
        q: '¿Por cuánto tiempo debo mantenerlo?',
        a: 'Consulte las fechas con el DMV. Si piensa cambiar de aseguradora, pregunte cómo coordinar las fechas para evitar una interrupción.',
      },
      {
        anchor: 'sr22-filing',
        q: '¿Cuánto tarda el trámite?',
        a: 'Pida a la aseguradora la fecha de presentación y confirme con el DMV si quedan otros requisitos. La presentación por sí sola no restablece su licencia.',
      },
      {
        q: '¿Cuánto cuesta?',
        a: 'Pida por separado el precio del seguro, el cargo por presentar el formulario y cualquier otro costo. Compare propuestas con los mismos límites y plazos.',
      },
    ],
  },
  {
    id: 'ayuda',
    heading: 'Reclamos y ayuda con su póliza',
    items: [
      {
        q: '¿Cuándo tendré mi comprobante de seguro?',
        a: 'Depende de cuándo la compañía confirme la cobertura y emita el documento. Si ya tiene póliza, llámenos para solicitar una copia.',
      },
      original[4],
      original[5],
      {
        q: '¿Pueden ayudarme a reportar un reclamo?',
        a: 'Le ayudamos a localizar el número de reclamos de su aseguradora y a identificar los datos de la póliza que le pedirán. La aseguradora evalúa el reclamo.',
      },
      {
        q: '¿Me pueden atender en español o en árabe?',
        a: 'Sí. Cuando llame a la oficina de Downey, díganos si prefiere hablar en español, inglés o árabe.',
      },
    ],
  },
];
