import ItemCard from './ItemCard'

export default function FileGrid({ items, onOpen, onAction }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} onOpen={onOpen} onAction={onAction} />
      ))}
    </div>
  )
}