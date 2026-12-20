using AutoMapper;
using TravelAgency.Application.Features.Destinations;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class DestinationProfile : Profile
{
    public DestinationProfile()
    {
        // Параметр проекции en (ФТ-14.2): перевод выбирается на стороне БД, без перевода — русский текст.
        var en = false;
        var tg = false;

        CreateMap<CreateDestinationDto, Destination>(MemberList.Source);
        CreateMap<UpdateDestinationDto, Destination>(MemberList.Source);
        CreateMap<Destination, DestinationListItemDto>()
            .ForMember(d => d.Name, o => o.MapFrom(s => tg && s.NameTg != null ? s.NameTg : en && s.NameEn != null ? s.NameEn : s.Name))
            .ForMember(d => d.CountryName, o => o.MapFrom(s => tg && s.Country!.NameTg != null ? s.Country.NameTg : en && s.Country!.NameEn != null ? s.Country.NameEn : s.Country!.Name));
        CreateMap<Destination, DestinationDto>()
            .ForMember(d => d.Name, o => o.MapFrom(s => tg && s.NameTg != null ? s.NameTg : en && s.NameEn != null ? s.NameEn : s.Name))
            .ForMember(d => d.Description, o => o.MapFrom(s => tg && s.DescriptionTg != null ? s.DescriptionTg : en && s.DescriptionEn != null ? s.DescriptionEn : s.Description))
            .ForMember(d => d.CountryName, o => o.MapFrom(s => tg && s.Country!.NameTg != null ? s.Country.NameTg : en && s.Country!.NameEn != null ? s.Country.NameEn : s.Country!.Name))
            .ForMember(d => d.Hotels, o => o.Ignore())
            .ForMember(d => d.Tours, o => o.Ignore());
    }
}
