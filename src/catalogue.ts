export type Product = {
  id: string
  name: string
  type: 'Kitchen sinks' | 'Vanities'
  material: string
  form: string
  description: string
  sizes: string[]
  finishes: string[]
}
export const phone = '919873108210'
export const whatsapp = (text: string) => 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)
export const finishNames: Record<string, string> = {
  black: 'Matte Black',
  gold: 'Matte Gold',
  rose: 'Matte Rose Gold',
  mirror: 'Mirror Steel',
  matte: 'Matte Steel',
  brushed: 'Matte Steel',
  smart: 'Polished Steel',
  silk: 'Silk',
  oscar: 'Polished Steel',
  vanity: 'Golden Mica',
}
const standard = ['18×16×8', '20×17×8', '21×18×8', '22×18×8', '24×18×9']
const steel = '202 stainless steel'
export const bowls = [
  { label: 'Single bowl', image: 'brushed', sizes: ['24×18', '18×16'] },
  { label: 'Double bowl', image: 'double', sizes: ['37×18', '45×20'] },
]
export const products: Product[] = [
  {
    id: '202',
    name: 'Handmade 202',
    type: 'Kitchen sinks',
    material: steel,
    form: 'Single bowl',
    description:
      'A deep, straight-sided bowl with tight corners. Choose soft matte steel or bring a warmer tone to your worktop with gold or rose gold.',
    sizes: ['24×18×10', '21×18×10', '18×16×10', '27×18×10', '30×18×10'],
    finishes: ['black', 'matte', 'mirror', 'gold', 'rose'],
  },
  {
    id: '304',
    name: 'Handmade 304',
    type: 'Kitchen sinks',
    material: '304 stainless steel',
    form: 'Single or double bowl',
    description:
      'Handmade in corrosion-resistant 304 steel, with a soft matte surface. The two wider sizes pair separate bowls for washing and rinsing.',
    sizes: bowls.flatMap((b) => b.sizes),
    finishes: ['brushed'],
  },
  {
    id: 'golden',
    name: 'Golden Vanity',
    type: 'Vanities',
    material: 'HDHMR board',
    form: 'Vanity cabinet',
    description:
      'Deep green marbling and fine gold accents frame a pair of drawers and a tall cabinet. The mica finish is set over high-density, moisture-resistant board.',
    sizes: [],
    finishes: ['vanity'],
  },
  {
    id: 'smart',
    name: 'Smart Series',
    type: 'Kitchen sinks',
    material: steel,
    form: 'Square bowl',
    description:
      'A geometric bowl with softened corners and a square drain. Available in two footprints for compact and full-sized worktops.',
    sizes: ['18×16×8', '24×18×9'],
    finishes: ['smart'],
  },
  {
    id: 'premium',
    name: 'Premium Series',
    type: 'Kitchen sinks',
    material: steel,
    form: 'Oval bowl',
    description:
      'The Silk series pairs a smooth finish with the gentle curve of an oval bowl. Choose from five sizes, up to nine inches deep.',
    sizes: standard,
    finishes: ['silk'],
  },
  {
    id: 'oscar',
    name: 'Oscar Series',
    type: 'Kitchen sinks',
    material: steel,
    form: 'Oval bowl',
    description:
      'A softly rounded basin from the Deluxe range. Eight footprints give you room to plan anything from a small prep area to a family kitchen.',
    sizes: ['12×12', '15×12', '14×16', ...standard],
    finishes: ['oscar'],
  },
]
export const sizesFor = (p: Product, finish: string) =>
  p.id === '202' && finish !== 'matte' ? ['24×18'] : p.sizes
export function selection(
  product: Product,
  finish = product.finishes[0],
  size = sizesFor(product, finish)[0] || '',
) {
  const double = product.id === '304' && bowls[1].sizes.includes(size)
  const form = double ? 'Double bowl' : product.id === '304' ? 'Single bowl' : product.form
  return {
    product,
    finish,
    size,
    form,
    id: [product.id, finish, size].join('-'),
    image: double ? 'double' : finish,
  }
}
export type Selection = ReturnType<typeof selection>
export const photo = (id: string) => '/images/' + id + '.webp'
export function describe(item: Selection) {
  return [item.form, finishNames[item.finish], item.size && item.size + ' in']
    .filter(Boolean)
    .join(' · ')
}
